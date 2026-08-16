import * as React from 'react';
import { ExternalLink, Image, PlayCircle, AlignLeft, Archive } from 'lucide-react';
import { getInitials, stringToColor, linkifyText } from '@/lib/utils';
import type { MediaItem, QuotedTweet } from '../../types';

export interface BookmarkCardProps {
  id: string;
  avatar?: string;
  displayName: string;
  handle: string;
  text: string;
  tags: string[];
  date: string;
  media: MediaItem[];
  mediaType: 'photo' | 'video' | 'thread' | 'post';
  externalUrl: string;
  compact?: boolean;
  onClick?: () => void;
  quotedTweet?: QuotedTweet;
  status?: 'unavailable';
}

function Avatar({ src, name, handle }: { src?: string; name: string; handle: string }) {
  const [failed, setFailed] = React.useState(false);
  const initials = getInitials(name);
  const color = stringToColor(handle || name);

  if (!src || failed) {
    return (
      <div
        className="flex items-center justify-center rounded-full text-white font-bold flex-shrink-0 text-[13px]"
        style={{ background: color, width: 40, height: 40 }}
      >
        {initials}
      </div>
    );
  }
  return (
    <img
      src={src} alt={name}
      className="rounded-full flex-shrink-0 object-cover bg-bg-input"
      style={{ width: 40, height: 40 }}
      onError={() => setFailed(true)}
    />
  );
}

function TypeBadge({ type }: { type: string }) {
  const config: Record<string, { icon: React.ReactNode; label: string }> = {
    photo:  { icon: <Image className="w-3 h-3" />,       label: 'photo' },
    video:  { icon: <PlayCircle className="w-3 h-3" />,  label: 'video' },
    thread: { icon: <AlignLeft className="w-3 h-3" />,   label: 'thread' },
  };
  const c = config[type];
  if (!c) return null;
  return (
    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full border border-border-x text-text-muted text-[12px]">
      {c.icon}{c.label}
    </span>
  );
}

function UnavailableBadge() {
  return (
    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full border border-border-x text-text-muted text-[12px]" title="This post was removed from X, but your saved copy is preserved">
      <Archive className="w-3 h-3" />
      No longer available on X
    </span>
  );
}

export default function BookmarkCard({ avatar, displayName, handle, text, tags, date, media, mediaType, externalUrl, onClick, quotedTweet, status }: BookmarkCardProps) {
  return (
    <div
      className="border border-border-x rounded-xl bg-bg-card hover:bg-bg-hover cursor-pointer transition-colors group overflow-hidden mb-3 break-inside-avoid"
      onClick={onClick}
    >
      {/* Author row */}
      <div className="flex items-start gap-3 p-4 pb-2">
        <Avatar src={avatar} name={displayName} handle={handle} />
        <div className="flex-1 min-w-0">
          <div className="text-text-primary font-bold text-[15px] truncate">{displayName}</div>
          <div className="text-text-muted text-[14px]">@{handle}</div>
        </div>
        <a
          href={externalUrl}
          target="_blank"
          rel="noreferrer"
          className="text-text-muted hover:text-x-blue opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 mt-0.5"
          onClick={e => e.stopPropagation()}
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      {/* Text */}
      <p className="text-text-primary text-[15px] leading-[20px] px-4 pb-2 break-words">{linkifyText(text)}</p>

      {/* Media */}
      {media.length > 0 && (
        <div className="px-4 pb-2">
          <div className="rounded-xl overflow-hidden border border-border-x relative">
            <img
              src={media[0].thumb ?? media[0].url}
              className="w-full"
              alt=""
              style={media[0].width && media[0].height ? { aspectRatio: `${media[0].width}/${media[0].height}` } : undefined}
            />
            {mediaType === 'video' && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                <div className="w-11 h-11 rounded-full bg-black/60 flex items-center justify-center">
                  <PlayCircle className="w-6 h-6 text-white" />
                </div>
              </div>
            )}
            {media.length > 1 && (
              <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[11px] px-1.5 py-0.5 rounded-full font-medium">
                +{media.length - 1} more
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quoted tweet */}
      {quotedTweet && (
        <div className="mx-4 mb-2 border border-border-x rounded-xl p-3 bg-bg-base">
          <div className="flex items-center gap-1.5 mb-1 min-w-0">
            <span className="text-text-primary font-bold text-[13px] truncate">{quotedTweet.authorName}</span>
            <span className="text-text-muted text-[13px] flex-shrink-0">@{quotedTweet.authorHandle}</span>
          </div>
          <p className="text-text-muted text-[13px] leading-[18px] line-clamp-3 break-words">{quotedTweet.text}</p>
          {quotedTweet.media && quotedTweet.media.length > 0 && (
            <div className="mt-2 rounded-lg overflow-hidden">
              <img
                src={quotedTweet.media[0].thumb ?? quotedTweet.media[0].url}
                className="w-full"
                alt=""
                style={quotedTweet.media[0].width && quotedTweet.media[0].height ? { aspectRatio: `${quotedTweet.media[0].width}/${quotedTweet.media[0].height}` } : undefined}
              />
            </div>
          )}
        </div>
      )}

      {/* Footer: badges + date */}
      <div className="flex items-center flex-wrap gap-1.5 px-4 pb-3 pt-1">
        <TypeBadge type={mediaType} />
        {status === 'unavailable' && <UnavailableBadge />}
        {tags.slice(0, 3).map(tag => (
          <span key={tag} className="px-2 py-0.5 rounded-full border border-border-x text-text-muted text-[12px]">
            {tag}
          </span>
        ))}
        <span className="ml-auto text-text-muted text-[13px] flex-shrink-0">{date}</span>
      </div>
    </div>
  );
}
