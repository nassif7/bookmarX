export interface MediaItem {
  type: string;
  url: string;
  thumb?: string;
  width?: number;
  height?: number;
}

export interface QuotedTweet {
  text: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  media?: MediaItem[];
}

export interface Bookmark {
  id: string;
  text: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  tweetUrl: string;
  dateBookmarked: string;
  createdAt: string;
  media?: MediaItem[];
  mediaType: 'photo' | 'video' | 'thread' | 'post';
  hashtags?: string[];
  mentions?: string[];
  categoryId?: string | null;
  tagIds?: string[];
  syncedByHandles?: string[];
  status?: 'unavailable';
  quotedTweet?: QuotedTweet;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  keywords: string[];
  createdAt: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  accent: string;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning';
}
