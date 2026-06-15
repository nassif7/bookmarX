interface Props {
  count: number;
  onCancel: () => void;
}

function Step({ n, text, done }: { n: number; text: string; done?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div
        className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-0.5 transition-colors ${
          done
            ? 'bg-green-500 text-white'
            : 'bg-bg-input text-text-muted'
        }`}
      >
        {done ? '✓' : n}
      </div>
      <p className={`text-[13px] leading-relaxed ${done ? 'text-text-muted line-through' : 'text-text-primary'}`}>
        {text}
      </p>
    </div>
  );
}

export default function OnboardingSyncModal({ count, onCancel }: Props) {
  const hasStarted = count > 0;

  return (
    /* Full-panel blocking overlay — pointer-events-none on nothing, entire surface blocks clicks */
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ background: 'var(--bg-blur)', backdropFilter: 'blur(8px)' }}>
      <div className="bg-bg-card border border-border-x rounded-2xl w-full max-w-sm flex flex-col items-center gap-5 p-7 shadow-2xl">

        {/* Logo */}
        <div className="flex items-center gap-2 text-x-blue">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
          </svg>
          <span className="font-bold text-[17px] tracking-tight">BookMarquee</span>
        </div>

        {/* Spinner */}
        <div className="relative flex items-center justify-center">
          <div className="w-16 h-16 border-[3px] border-border-x border-t-x-blue rounded-full animate-spin" />
          <div className="absolute w-10 h-10 border-[2px] border-transparent border-t-x-blue/40 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.2s' }} />
        </div>

        {/* Status */}
        <div className="text-center">
          <p className="text-text-primary font-bold text-[16px]">Importing your bookmarks</p>
          <p className="text-x-blue text-[14px] font-semibold mt-1 min-h-[20px]">
            {hasStarted
              ? `${count} bookmark${count !== 1 ? 's' : ''} captured so far`
              : 'Opening x.com/bookmarks…'}
          </p>
        </div>

        {/* Warning */}
        <div className="w-full bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
          <p className="text-amber-600 dark:text-amber-400 text-[12px] font-semibold leading-relaxed text-center">
            Don't close or navigate away from x.com — it will interrupt the sync
          </p>
        </div>

        {/* Steps */}
        <div className="w-full flex flex-col gap-3">
          <Step n={1} text="Opened x.com/bookmarks in a tab" done={true} />
          <Step n={2} text="Scrolling and capturing your bookmarks automatically" done={false} />
          <Step n={3} text="BookMarquee opens automatically when done" done={false} />
        </div>

        {/* Divider */}
        <div className="w-full border-t border-border-x" />

        {/* Cancel */}
        <button
          className="text-text-muted text-[13px] hover:text-red-500 transition-colors px-4 py-1.5 rounded-full border border-border-x hover:border-red-500"
          onClick={onCancel}
        >
          Cancel sync
        </button>
      </div>
    </div>
  );
}
