import type { Bookmark, Category } from '../../types';
import BookmarkCard from './BookmarkCard';

interface Props {
  bookmarks: Bookmark[];
  categories: Category[];
  onBookmarkClick: (id: string) => void;
}

export default function BookmarkList({ bookmarks, onBookmarkClick }: Props) {
  return (
    <main className="content">
      {bookmarks.map(b => (
        <BookmarkCard
          key={b.id}
          id={b.id}
          avatar={b.authorAvatar}
          displayName={b.authorName}
          handle={b.authorHandle}
          text={b.text}
          tags={b.hashtags ?? []}
          date={new Date(b.dateBookmarked).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          media={b.media ?? []}
          mediaType={b.mediaType}
          externalUrl={b.tweetUrl}
          quotedTweet={b.quotedTweet}
          onClick={() => onBookmarkClick(b.id)}
        />
      ))}
    </main>
  );
}
