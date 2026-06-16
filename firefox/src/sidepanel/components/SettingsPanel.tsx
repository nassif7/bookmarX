import { useRef } from 'react';
import { X, RefreshCw, FolderOpen, Download, Upload, Coffee } from 'lucide-react';

const ACCENT_PRESETS = [
  { color: '#1d9bf0', label: 'Twitter Blue' },
  { color: '#f97316', label: 'Orange' },
  { color: '#6366f1', label: 'Indigo' },
  { color: '#8b5cf6', label: 'Violet' },
  { color: '#ec4899', label: 'Pink' },
  { color: '#10b981', label: 'Emerald' },
  { color: '#0ea5e9', label: 'Sky' },
  { color: '#ef4444', label: 'Red' },
];

interface Props {
  theme: string;
  accent: string;
  onClose: () => void;
  onTheme: (t: string) => void;
  onAccent: (c: string) => void;
  onSync: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImport: (file: File) => void;
  onManage: () => void;
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 py-4 border-b border-border-x last:border-0">
      <span className="text-text-muted text-[12px] font-medium uppercase tracking-wide">{label}</span>
      {children}
    </div>
  );
}

function ActionBtn({ onClick, icon, children }: { onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border-x text-text-primary text-[14px] hover:bg-bg-hover transition-colors text-left"
      onClick={onClick}
    >
      <span className="text-text-muted">{icon}</span>
      {children}
    </button>
  );
}

export default function SettingsPanel({ theme, accent, onClose, onTheme, onAccent, onSync, onExportJson, onExportCsv, onImport, onManage }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-bg-card border border-border-x rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-x flex-shrink-0">
          <span className="text-text-primary font-bold text-[15px]">Settings</span>
          <button className="p-1 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors" onClick={onClose}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-4">
          {/* Appearance */}
          <Section label="Appearance">
            <div className="flex rounded-xl border border-border-x overflow-hidden">
              {(['light', 'system', 'dark'] as const).map(t => (
                <button
                  key={t}
                  className={`flex-1 py-2 text-[14px] text-center transition-colors ${
                    theme === t
                      ? 'bg-text-primary text-bg-base font-semibold'
                      : 'text-text-muted hover:text-text-primary hover:bg-bg-hover'
                  }`}
                  onClick={() => onTheme(t)}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </Section>

          {/* Accent color */}
          <Section label="Accent color">
            <div className="flex items-center gap-2 flex-wrap">
              {ACCENT_PRESETS.map(p => (
                <button
                  key={p.color}
                  className={`w-7 h-7 rounded-full transition-transform hover:scale-110 ${
                    accent === p.color ? 'ring-2 ring-text-primary ring-offset-2 ring-offset-bg-card' : ''
                  }`}
                  style={{ background: p.color }}
                  title={p.label}
                  onClick={() => onAccent(p.color)}
                />
              ))}
              <div className="relative w-7 h-7">
                <input
                  type="color"
                  title="Custom color"
                  value={accent}
                  onChange={e => onAccent(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="w-7 h-7 rounded-full border-2 border-dashed border-border-x flex items-center justify-center text-text-muted text-xs">
                  +
                </div>
              </div>
            </div>
          </Section>

          {/* Sync */}
          <Section label="Sync bookmarks from X">
            <ActionBtn onClick={onSync} icon={<RefreshCw className="w-4 h-4" />}>Sync now</ActionBtn>
          </Section>

          {/* Collections */}
          <Section label="Collections">
            <ActionBtn onClick={onManage} icon={<FolderOpen className="w-4 h-4" />}>Manage collections</ActionBtn>
          </Section>

          {/* Export */}
          <Section label="Export data">
            <div className="flex gap-2">
              <ActionBtn onClick={onExportJson} icon={<Download className="w-4 h-4" />}>Export JSON</ActionBtn>
              <ActionBtn onClick={onExportCsv} icon={<Download className="w-4 h-4" />}>Export CSV</ActionBtn>
            </div>
          </Section>

          {/* Import */}
          <Section label="Import data">
            <input ref={fileInputRef} type="file" accept=".json" className="hidden"
              onChange={e => { const file = e.target.files?.[0]; if (file) { onImport(file); e.target.value = ''; } }} />
            <ActionBtn onClick={() => fileInputRef.current?.click()} icon={<Upload className="w-4 h-4" />}>Import JSON</ActionBtn>
          </Section>

          {/* Support */}
          <Section label="Support BookMarquee">
            <a
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border-x text-text-primary text-[14px] hover:bg-bg-hover transition-colors"
              href="https://ko-fi.com/nn498137"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Coffee className="w-4 h-4 text-text-muted" />
              Buy me a coffee
            </a>
          </Section>
        </div>
      </div>
    </div>
  );
}
