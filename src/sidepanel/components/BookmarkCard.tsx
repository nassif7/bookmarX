import * as React from 'react';
import { ExternalLink, ImageIcon, PlayCircle, AlignLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getInitials, stringToColor } from '@/lib/utils';

interface BookmarkCardProps {
  id: string;
  avatar?: string;
  displayName: string;
  handle: string;
  text: string;
  tags: string[];
  date: string;
  mediaUrls: string[];
  mediaType: 'photo' | 'video' | 'thread' | 'post';
  externalUrl: string;
  collectionColor?: string;
  compact?: boolean;
  onClick?: () => void;
}

function MediaTypeBadge({ type }: { type: string }) {
  const icons: Record<string, React.ReactNode> = {
    photo:  <ImageIcon className="w-3 h-3" />,
    video:  <PlayCircle className="w-3 h-3" />,
    thread: <AlignLeft className="w-3 h-3" />,
    post:   null,
  };
  if (type === 'post') return null;
  return (
    <Badge variant="media" className="gap-1">
      {icons[type]}
      {type}
    </Badge>
  );
}

function Avatar({ src, name, handle }: { src?: string; name: string; handle: string }) {
  const [failed, setFailed] = React.useState(false);
  const initials = getInitials(name);
  const color = stringToColor(handle || name);

  if (!src || failed) {
    return (
      <div
        className="flex items-center justify-center rounded-full text-white text-xs font-bold flex-shrink-0"
        style={{ background: color, width: '36px', height: '36px' }}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      className="rounded-full flex-shrink-0 bg-bg-hover object-cover"
      style={{ width: '36px', height: '36px' }}
      onError={() => setFailed(true)}
    />
  );
}

function SmallAvatar({ src, name, handle }: { src?: string; name: string; handle: string }) {
  const [failed, setFailed] = React.useState(false);
  const initials = getInitials(name);
  const color = stringToColor(handle || name);

  if (!src || failed) {
    return (
      <div
        className="flex items-center justify-center rounded-full text-white text-[10px] font-bold flex-shrink-0"
        style={{ background: color, width: '32px', height: '32px' }}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      className="rounded-full flex-shrink-0 bg-bg-hover object-cover"
      style={{ width: '32px', height: '32px' }}
      onError={() => setFailed(true)}
    />
  );
}

export default function BookmarkCard({
  avatar, displayName, handle, text, tags, date, mediaUrls, mediaType,
  externalUrl, compact = true, onClick,
}: BookmarkCardProps) {
  if (compact) {
    return (
      <div
        className="flex flex-col gap-2 px-4 py-3 border-b border-border-x hover:bg-bg-hover cursor-pointer transition-colors group"
        onClick={onClick}
      >
        <div className="flex items-center gap-2">
          <Avatar src={avatar} name={displayName} handle={handle} />
          <div className="flex-1 min-w-0">
            <span className="text-text-primary font-semibold text-sm truncate">{displayName}</span>
            <span className="text-text-muted text-sm ml-1">@{handle}</span>
          </div>
          <a
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
            onClick={e => e.stopPropagation()}
          >
            <ExternalLink className="w-4 h-4 text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
          </a>
        </div>
        <p className="text-text-primary text-sm leading-relaxed line-clamp-3">{text}</p>
        {mediaUrls.length > 0 && (
          <img src={mediaUrls[0]} className="w-full h-32 object-cover rounded-xl" alt="" />
        )}
        <div className="flex items-center gap-2 flex-wrap">
          <MediaTypeBadge type={mediaType} />
          {tags.map(tag => <Badge key={tag}>{tag}</Badge>)}
          <span className="ml-auto text-text-muted text-xs">{date}</span>
        </div>
      </div>
    );
  }

  // Magazine / masonry card
  return (
    <div
      className="break-inside-avoid mb-3 rounded-2xl border border-border-x bg-bg-card hover:border-x-blue cursor-pointer transition-colors group overflow-hidden"
      onClick={onClick}
    >
      <div className="flex items-center gap-2 p-3 pb-2">
        <SmallAvatar src={avatar} name={displayName} handle={handle} />
        <div className="flex-1 min-w-0">
          <div className="text-text-primary font-semibold text-[13px] truncate">{displayName}</div>
          <div className="text-text-muted text-xs">@{handle}</div>
        </div>
      </div>
      <p className="text-text-primary text-[13px] leading-relaxed px-3 pb-2 line-clamp-4">{text}</p>
      {mediaUrls.length > 0 && (
        <div className="relative">
          <img src={mediaUrls[0]} className="w-full object-cover max-h-56" alt="" />
          {mediaUrls.length > 1 && (
            <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-0.5 rounded-full">
              +{mediaUrls.length - 1} more
            </div>
          )}
        </div>
      )}
      <div className="flex items-center gap-1.5 flex-wrap p-3 pt-2">
        <MediaTypeBadge type={mediaType} />
        {tags.slice(0, 3).map(tag => <Badge key={tag}>{tag}</Badge>)}
        <a
          href={externalUrl}
          target="_blank"
          rel="noreferrer"
          className="ml-auto"
          onClick={e => e.stopPropagation()}
        >
          <ExternalLink className="w-3.5 h-3.5 text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
        </a>
      </div>
      <div className="px-3 pb-2.5 text-text-muted text-xs">{date}</div>
    </div>
  );
}
