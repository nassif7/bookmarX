// Runs in the MAIN world — same JS context as X's own code.
// Intercepts fetch to capture bookmark API responses, then
// forwards to content.ts (isolated world) via postMessage.
(function () {
  'use strict';

  function isBookmarkEndpoint(url: string): boolean {
    return (
      url.includes('x.com') || url.includes('twitter.com') || url.startsWith('/')
    ) && /Bookmark/.test(url);
  }

  function extractInstructions(data: Record<string, unknown>): unknown[] {
    const d = data?.data as Record<string, unknown> | undefined;
    return (
      (d?.bookmark_timeline_v2 as Record<string, unknown> | undefined)?.timeline as Record<string, unknown> | undefined
    )?.instructions as unknown[] ||
      ((d?.bookmark_timeline as Record<string, unknown> | undefined)?.timeline as Record<string, unknown> | undefined)?.instructions as unknown[] ||
      ((d?.bookmarks as Record<string, unknown> | undefined)?.timeline as Record<string, unknown> | undefined)?.instructions as unknown[] ||
      ((d?.bookmarkDetails as Record<string, unknown> | undefined)?.timeline as Record<string, unknown> | undefined)?.instructions as unknown[] ||
      [];
  }

  interface MediaItem {
    type: string;
    url: string;
    thumb?: string;
    width?: number;
    height?: number;
  }

  interface QuotedTweet {
    text: string;
    authorName: string;
    authorHandle: string;
    authorAvatar: string;
    media?: MediaItem[];
  }

  interface ParsedBookmark {
    id: string;
    text: string;
    authorName: string;
    authorHandle: string;
    authorAvatar: string;
    tweetUrl: string;
    dateBookmarked: string;
    media: MediaItem[];
    mediaType: string;
    hashtags: string[];
    mentions: string[];
    createdAt: string;
    quotedTweet?: QuotedTweet;
  }

  // Placeholder for a bookmarked tweet that's no longer available on X (deleted, suspended
  // account, etc.) — X returns a tombstone object instead of real tweet data for these.
  interface UnavailableTweetMarker {
    id: string;
    unavailable: true;
    reason: string;
  }

  function extractTweetIdFromEntryId(entryId: string | undefined): string | undefined {
    return entryId?.match(/tweet-(\d+)/)?.[1];
  }

  function parseTweet(tweetResult: Record<string, unknown> | null | undefined, entryId?: string): ParsedBookmark | UnavailableTweetMarker | null {
    if (!tweetResult) return null;

    const isVisibilityWrapped = tweetResult.__typename === 'TweetWithVisibilityResults';
    const tweetCandidate = (isVisibilityWrapped
      ? (tweetResult as Record<string, unknown>).tweet
      : tweetResult) as Record<string, unknown> | null | undefined;

    // Tweets nested under TweetWithVisibilityResults don't carry __typename at all,
    // so validate those by shape (rest_id + legacy) instead of requiring __typename === 'Tweet'.
    const isValidTweet = !!tweetCandidate && (isVisibilityWrapped
      ? !!tweetCandidate.rest_id && !!tweetCandidate.legacy
      : tweetCandidate.__typename === 'Tweet');

    if (!isValidTweet) {
      const reason = (isVisibilityWrapped
        ? (tweetCandidate?.__typename as string | undefined) ?? (tweetResult.__typename as string | undefined)
        : (tweetResult.__typename as string | undefined)) ?? 'unknown';
      const id = (tweetCandidate?.rest_id as string | undefined)
        ?? (tweetResult.rest_id as string | undefined)
        ?? (tweetResult.id as string | undefined)
        ?? extractTweetIdFromEntryId(entryId);
      // No way to identify which tweet this was — nothing we can archive or prune correctly.
      if (!id) return null;
      return { id, unavailable: true, reason };
    }

    const tweet = tweetCandidate as Record<string, unknown>;

    const tweetId = tweet.rest_id as string | undefined;
    if (!tweetId) return null;

    const userResult = ((tweet.core as Record<string, unknown>)?.user_results as Record<string, unknown>)?.result as Record<string, unknown> | undefined;
    const userCore = (userResult?.core as Record<string, unknown>) ?? {};
    const userLegacy = (userResult?.legacy as Record<string, unknown>) ?? {};
    const tweetLegacy = (tweet.legacy as Record<string, unknown>) ?? {};

    const mediaItems = [
      ...((tweetLegacy.extended_entities as Record<string, unknown[]> | undefined)?.media ?? []),
      ...((tweetLegacy.entities as Record<string, unknown[]> | undefined)?.media ?? []),
    ] as Array<Record<string, unknown>>;

    const seenMedia = new Set<string>();
    const media: MediaItem[] = [];
    for (const m of mediaItems) {
      const thumb = (m.media_url_https || m.url) as string;
      if (seenMedia.has(thumb)) continue;
      seenMedia.add(thumb);
      const mType = m.type as string;
      const origInfo = m.original_info as Record<string, number> | undefined;
      if (mType === 'video' || mType === 'animated_gif') {
        const videoInfo = m.video_info as Record<string, unknown> | undefined;
        const variants = (videoInfo?.variants as Array<{ content_type: string; url: string; bitrate?: number }> | undefined) ?? [];
        const best = variants
          .filter(v => v.content_type === 'video/mp4')
          .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))[0];
        const aspectRatio = videoInfo?.aspect_ratio as [number, number] | undefined;
        const item: MediaItem = { type: mType, url: best?.url ?? thumb, thumb };
        if (aspectRatio) { item.width = aspectRatio[0]; item.height = aspectRatio[1]; }
        media.push(item);
      } else {
        const item: MediaItem = { type: mType, url: thumb };
        if (origInfo?.width) item.width = origInfo.width;
        if (origInfo?.height) item.height = origInfo.height;
        media.push(item);
      }
    }

    const authorHandle = (userCore.screen_name || userLegacy.screen_name || '') as string;

    let mediaType = 'post';
    if (media.some(m => m.type === 'video' || m.type === 'animated_gif')) mediaType = 'video';
    else if (media.some(m => m.type === 'photo')) mediaType = 'photo';
    else if (
      tweetLegacy.in_reply_to_screen_name &&
      authorHandle &&
      (tweetLegacy.in_reply_to_screen_name as string).toLowerCase() === authorHandle.toLowerCase()
    ) mediaType = 'thread';

    // Extract quoted tweet
    let quotedTweet: QuotedTweet | undefined;
    const quotedResult = (tweet.quoted_status_result as Record<string, unknown>)?.result as Record<string, unknown> | undefined;
    if (quotedResult) {
      const qTweet = (quotedResult.__typename === 'TweetWithVisibilityResults'
        ? (quotedResult.tweet as Record<string, unknown>)
        : quotedResult) as Record<string, unknown> | undefined;
      if (qTweet?.__typename === 'Tweet') {
        const qUserResult = ((qTweet.core as Record<string, unknown>)?.user_results as Record<string, unknown>)?.result as Record<string, unknown> | undefined;
        const qUserCore = (qUserResult?.core as Record<string, unknown>) ?? {};
        const qUserLegacy = (qUserResult?.legacy as Record<string, unknown>) ?? {};
        const qLegacy = (qTweet.legacy as Record<string, unknown>) ?? {};
        const qMediaItems = [
          ...((qLegacy.extended_entities as Record<string, unknown[]> | undefined)?.media ?? []),
          ...((qLegacy.entities as Record<string, unknown[]> | undefined)?.media ?? []),
        ] as Array<Record<string, unknown>>;
        const qMedia: MediaItem[] = [];
        const qSeen = new Set<string>();
        for (const m of qMediaItems) {
          const thumb = (m.media_url_https || m.url) as string;
          if (qSeen.has(thumb)) continue;
          qSeen.add(thumb);
          const mType = m.type as string;
          const origInfo = m.original_info as Record<string, number> | undefined;
          if (mType === 'video' || mType === 'animated_gif') {
            const videoInfo = m.video_info as Record<string, unknown> | undefined;
            const variants = (videoInfo?.variants as Array<{ content_type: string; url: string; bitrate?: number }> | undefined) ?? [];
            const best = variants.filter(v => v.content_type === 'video/mp4').sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))[0];
            const aspectRatio = videoInfo?.aspect_ratio as [number, number] | undefined;
            const item: MediaItem = { type: mType, url: best?.url ?? thumb, thumb };
            if (aspectRatio) { item.width = aspectRatio[0]; item.height = aspectRatio[1]; }
            qMedia.push(item);
          } else {
            const item: MediaItem = { type: mType, url: thumb };
            if (origInfo?.width) item.width = origInfo.width;
            if (origInfo?.height) item.height = origInfo.height;
            qMedia.push(item);
          }
        }
        quotedTweet = {
          text: (qLegacy.full_text as string) || '',
          authorName: ((qUserCore.name || qUserLegacy.name) as string) || '',
          authorHandle: ((qUserCore.screen_name || qUserLegacy.screen_name) as string) || '',
          authorAvatar: ((qUserResult as Record<string, Record<string, string>> | undefined)?.avatar?.image_url || qUserLegacy.profile_image_url_https as string) || '',
          media: qMedia.length > 0 ? qMedia : undefined,
        };
      }
    }

    return {
      id: tweetId,
      text: (tweetLegacy.full_text as string) || '',
      authorName: ((userCore.name || userLegacy.name) as string) || '',
      authorHandle,
      authorAvatar: ((userResult as Record<string, Record<string, string>> | undefined)?.avatar?.image_url || userLegacy.profile_image_url_https as string) || '',
      tweetUrl: `https://x.com/${authorHandle}/status/${tweetId}`,
      dateBookmarked: new Date().toISOString(),
      media,
      mediaType,
      hashtags: ((tweetLegacy.entities as Record<string, Array<{ text: string }>> | undefined)?.hashtags ?? []).map(h => h.text),
      mentions: ((tweetLegacy.entities as Record<string, Array<{ screen_name: string }>> | undefined)?.user_mentions ?? []).map(m => m.screen_name),
      createdAt: (tweetLegacy.created_at as string) || new Date().toISOString(),
      quotedTweet,
    };
  }

  function processResponse(data: Record<string, unknown>): Array<ParsedBookmark | UnavailableTweetMarker> {
    const instructions = extractInstructions(data);
    const bookmarks: Array<ParsedBookmark | UnavailableTweetMarker> = [];

    for (const instruction of instructions) {
      const instr = instruction as Record<string, unknown>;
      if (instr.type !== 'TimelineAddEntries') continue;

      for (const entry of (instr.entries as Array<Record<string, unknown>>) ?? []) {
        let tweetResult = (entry?.content as Record<string, unknown>)?.itemContent as Record<string, unknown> | undefined;
        tweetResult = (tweetResult?.tweet_results as Record<string, unknown>)?.result as Record<string, unknown> | undefined;

        if (!tweetResult) {
          for (const item of ((entry?.content as Record<string, unknown>)?.items as Array<Record<string, unknown>>) ?? []) {
            const r = ((item?.item as Record<string, unknown>)?.itemContent as Record<string, unknown>)?.tweet_results as Record<string, unknown> | undefined;
            if (r?.result) { tweetResult = r.result as Record<string, unknown>; break; }
          }
        }

        const bookmark = parseTweet(tweetResult as Record<string, unknown> | null, entry?.entryId as string | undefined);
        if (bookmark) bookmarks.push(bookmark);
      }
    }

    return bookmarks;
  }

  function getLoggedInHandle(): string {
    const link = document.querySelector<HTMLAnchorElement>('a[data-testid="AppTabBar_Profile_Link"]');
    if (link?.href) {
      const match = link.href.match(/(?:x|twitter)\.com\/([^/?#]+)/);
      if (match?.[1]) return match[1];
    }
    return '';
  }

  // Buffer batches captured before content.ts is ready to listen
  const earlyBuffer: Array<Array<ParsedBookmark | UnavailableTweetMarker>> = [];
  let contentReady = false;

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window) return;
    if (event.data?.source !== 'bookmarquee-content' || event.data?.action !== 'READY') return;
    contentReady = true;
    const syncedByHandle = getLoggedInHandle();
    for (const batch of earlyBuffer) {
      window.postMessage({ source: 'bookmarquee-injected', action: 'BOOKMARKS_CAPTURED', bookmarks: batch, syncedByHandle }, '*');
    }
    earlyBuffer.length = 0;
  });

  function handleResponseData(url: string, data: Record<string, unknown>): void {
    if (isBookmarkEndpoint(url)) {
      const bookmarks = processResponse(data);
      if (bookmarks.length > 0) {
        if (contentReady) {
          const syncedByHandle = getLoggedInHandle();
          window.postMessage({ source: 'bookmarquee-injected', action: 'BOOKMARKS_CAPTURED', bookmarks, syncedByHandle }, '*');
        } else {
          earlyBuffer.push(bookmarks);
        }
      }
    }
  }

  // Intercept fetch
  const originalFetch = window.fetch;
  window.fetch = async function (...args: Parameters<typeof fetch>) {
    const response = await originalFetch.apply(this, args);
    try {
      const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url || '';
      response.clone().json().then((data: Record<string, unknown>) => handleResponseData(url, data)).catch(() => {});
    } catch (_) {}
    return response;
  };

  // Intercept XHR
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method: string, url: string | URL) {
    (this as XMLHttpRequest & { _bookmarqueeUrl: string })._bookmarqueeUrl = url.toString();
    return originalOpen.apply(this, arguments as unknown as Parameters<typeof originalOpen>);
  };

  XMLHttpRequest.prototype.send = function () {
    this.addEventListener('load', function (this: XMLHttpRequest & { _bookmarqueeUrl: string }) {
      try {
        const url = this._bookmarqueeUrl || '';
        if (isBookmarkEndpoint(url)) {
          const data = JSON.parse(this.responseText) as Record<string, unknown>;
          handleResponseData(url, data);
        }
      } catch (_) {}
    });
    return originalSend.apply(this, arguments as unknown as Parameters<typeof originalSend>);
  };
})();
