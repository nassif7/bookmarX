import { Square } from 'lucide-react';

interface Props {
  count: number;
  onStop: () => void;
  isOnboarding?: boolean;
}

export default function SyncOverlay({ count, onStop, isOnboarding }: Props) {
  return (
    <div className="absolute bottom-4 left-4 right-4 bg-bg-card border border-border-x rounded-2xl p-4 z-40 shadow-xl flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <div className="w-5 h-5 border-2 border-border-x border-t-x-blue rounded-full animate-spin flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-text-primary text-[14px] font-semibold">
            {isOnboarding ? 'Importing your bookmarks' : 'Syncing bookmarks'}
          </p>
          <p className="text-text-muted text-[13px]">
            {count > 0
              ? `${count} bookmark${count !== 1 ? 's' : ''} captured`
              : isOnboarding ? 'Opening x.com/bookmarks…' : 'Starting…'}
          </p>
        </div>
        <button
          className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-border-x text-text-muted text-[13px] hover:text-red-500 hover:border-red-500 transition-colors flex-shrink-0"
          onClick={onStop}
        >
          <Square className="w-3 h-3 fill-current" />
          Stop
        </button>
      </div>
      {isOnboarding && (
        <p className="text-text-muted text-[12px] pl-8">We'll close that tab when done</p>
      )}
    </div>
  );
}
