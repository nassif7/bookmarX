import { ShieldCheck, Sparkles, Wrench } from 'lucide-react';

interface Props {
  version: string;
  onClose: () => void;
}

export default function UpdateNoticeModal({ version, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-bg-card border border-border-x rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-border-x flex-shrink-0">
          <span className="text-text-primary font-bold text-[15px]">What's new in {version}</span>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-text-muted text-[12px] font-semibold uppercase tracking-wide">
              <Wrench className="w-3.5 h-3.5" /> Fixed
            </div>
            <p className="text-text-primary text-[14px] leading-[20px]">
              Sync was broken after X renamed Bookmarks to History. It's working again.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-text-muted text-[12px] font-semibold uppercase tracking-wide">
              <ShieldCheck className="w-3.5 h-3.5" /> Privacy
            </div>
            <p className="text-text-primary text-[14px] leading-[20px]">
              No more usage statistics. BookMarquee now sends nothing anywhere.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-text-muted text-[12px] font-semibold uppercase tracking-wide">
              <Sparkles className="w-3.5 h-3.5" /> New
            </div>
            <ul className="flex flex-col gap-2">
              <li className="text-text-primary text-[14px] leading-[20px]">
                Search now handles typos and partial matches.
              </li>
              <li className="text-text-primary text-[14px] leading-[20px]">
                Saved searches: save a search or filter combo and reapply it in one click.
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 pb-4 flex-shrink-0">
          <button
            className="w-full py-2.5 rounded-full bg-text-primary text-bg-base text-[14px] font-semibold hover:opacity-80 transition-opacity"
            onClick={onClose}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
