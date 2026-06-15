import { useEffect, useState } from 'react';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
import { Joyride as JoyrideRaw, STATUS } from 'react-joyride';
import type { EventData, TooltipRenderProps } from 'react-joyride';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Joyride = JoyrideRaw as any;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const STEPS: any[] = [
  {
    target: '[data-tour="search"]',
    title: 'Search',
    content: 'Search your bookmarks by text, author name, or hashtag.',
    disableBeacon: true,
    placement: 'bottom',
  },
  {
    target: '[data-tour="sync"]',
    title: 'Sync',
    content: 'Tap Sync anytime to pull your latest bookmarks from X.',
    disableBeacon: true,
    placement: 'bottom',
  },
  {
    target: '[data-tour="export"]',
    title: 'Export',
    content: 'Export your bookmarks as JSON for backup or to move them elsewhere.',
    disableBeacon: true,
    placement: 'bottom',
  },
  {
    target: '[data-tour="import"]',
    title: 'Import',
    content: 'Import a previously exported JSON file to restore your bookmarks.',
    disableBeacon: true,
    placement: 'bottom',
  },
  {
    target: '[data-tour="media-filter"]',
    title: 'Media type',
    content: 'Filter to show only photos, videos, or threads.',
    disableBeacon: true,
    placement: 'bottom',
  },
  {
    target: '[data-tour="collections"]',
    title: 'Collections',
    content: 'Your collections live here. Click any to filter your bookmarks.',
    disableBeacon: true,
    placement: 'right',
  },
  {
    target: '[data-tour="new-collection"]',
    title: 'New collection',
    content: 'Add keywords when creating a collection — bookmarks get sorted in automatically on every sync.',
    disableBeacon: true,
    placement: 'right',
  },
  {
    target: 'body',
    title: 'Resize the panel',
    content: 'Drag the left edge of the panel to make it wider or narrower.',
    disableBeacon: true,
    placement: 'center',
  },
];

function Tooltip({ backProps, continuous, index, isLastStep, primaryProps, skipProps, step, tooltipProps }: TooltipRenderProps) {
  const total = STEPS.length;
  return (
    <div
      {...tooltipProps}
      className="bg-bg-card border border-border-x rounded-2xl shadow-2xl p-4 flex flex-col gap-3"
      style={{ maxWidth: 240, zIndex: 10000 }}
    >
      <div className="flex items-start justify-between gap-2">
        {step.title && (
          <p className="text-text-primary font-bold text-[14px] leading-tight">{step.title as React.ReactNode}</p>
        )}
        <span className="text-text-muted text-[11px] tabular-nums flex-shrink-0 pt-0.5">
          {index + 1}/{total}
        </span>
      </div>
      <p className="text-text-muted text-[13px] leading-[18px]">{step.content as React.ReactNode}</p>
      <div className="flex items-center justify-between gap-2">
        <button
          {...skipProps}
          className="text-text-muted text-[12px] hover:text-text-primary transition-colors"
        >
          Skip tour
        </button>
        <div className="flex items-center gap-2">
          {index > 0 && (
            <button
              {...backProps}
              className="px-3 py-1.5 rounded-full border border-border-x text-text-muted text-[12px] hover:text-text-primary transition-colors"
            >
              Back
            </button>
          )}
          <button
            {...primaryProps}
            className="px-3 py-1.5 rounded-full bg-text-primary text-bg-base text-[12px] font-semibold hover:opacity-80 transition-opacity"
          >
            {isLastStep || !continuous ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface Props {
  run: boolean;
  onFinish: () => void;
}

export default function TourGuide({ run, onFinish }: Props) {
  const [steps, setSteps] = useState<any[]>([]);

  // Snapshot which targets exist in the DOM the moment the tour is triggered
  useEffect(() => {
    if (run) {
      setSteps(STEPS.filter(s => !!document.querySelector(s.target as string)));
    }
  }, [run]);

  const handleCallback = (data: EventData) => {
    if (data.status === STATUS.FINISHED || data.status === STATUS.SKIPPED) {
      onFinish();
    }
  };

  return (
    <Joyride
      steps={steps}
      run={run && steps.length > 0}
      continuous
      showSkipButton
      disableOverlayClose
      disableScrolling
      tooltipComponent={Tooltip}
      callback={handleCallback}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      styles={{
        options: { zIndex: 9999, arrowColor: 'transparent' },
        overlay: { backgroundColor: 'rgba(0,0,0,0.45)' },
        spotlight: { borderRadius: 12 },
      } as any}
    />
  );
}
