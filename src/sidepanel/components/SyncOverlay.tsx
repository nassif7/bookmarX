interface Props {
  count: number;
  onStop: () => void;
  isOnboarding?: boolean;
}

export default function SyncOverlay({ count, onStop, isOnboarding }: Props) {
  return (
    <div className="sync-overlay active">
      <div className="sync-card">
        <div className="sync-card-top">
          <div className="sync-spinner-lg" />
          <div className="sync-card-text">
            <span className="sync-card-title">
              {isOnboarding ? 'Importing your bookmarks' : 'Syncing bookmarks'}
            </span>
            <span className="sync-card-count">
              {count > 0
                ? `${count} bookmark${count !== 1 ? 's' : ''} captured so far`
                : isOnboarding ? 'Opening x.com/bookmarks…' : 'Starting…'}
            </span>
          </div>
          <button className="sync-stop-btn" onClick={onStop}>Stop</button>
        </div>
        <div className="sync-hints">
          {isOnboarding ? (<>
            <div className="sync-hint">
              <span className="sync-hint-num">1</span>
              We opened <strong>x.com/i/bookmarks</strong> for you and are syncing automatically
            </div>
            <div className="sync-hint">
              <span className="sync-hint-num">2</span>
              This may take a minute if you have many bookmarks
            </div>
            <div className="sync-hint">
              <span className="sync-hint-num">3</span>
              Once done, the tab closes and your bookmarks appear here, sorted
            </div>
          </>) : (<>
            <div className="sync-hint">
              <span className="sync-hint-num">1</span>
              Make sure you are on <strong>x.com/i/bookmarks</strong>
            </div>
            <div className="sync-hint">
              <span className="sync-hint-num">2</span>
              If nothing is captured after a few seconds, <strong>refresh x.com</strong> and try again
            </div>
            <div className="sync-hint">
              <span className="sync-hint-num">3</span>
              Sync stops automatically once it reaches already-saved bookmarks
            </div>
          </>)}
        </div>
      </div>
    </div>
  );
}
