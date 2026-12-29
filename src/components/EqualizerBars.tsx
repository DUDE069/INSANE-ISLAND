import React, { useEffect, useState } from 'react';

interface EqualizerBarsProps {
  isMediaPlaying?: boolean;
  maxHeight?: number;
  barWidthClass?: string;
  gapClass?: string;
  className?: string;
}

export const EqualizerBars: React.FC<EqualizerBarsProps> = React.memo(({
  isMediaPlaying = false,
  maxHeight = 13,
  barWidthClass = 'w-0.5',
  gapClass = 'gap-0.5',
  className = '',
}) => {
  const [bars, setBars] = useState<[number, number, number]>([0, 0, 0]);
  const lastActiveTimeRef = React.useRef<number>(Date.now());

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let active = true;

    // Watchdog: If no audio packet or event received for 300ms, immediately zero out bars so they never get stuck!
    const watchdog = setInterval(() => {
      if (Date.now() - lastActiveTimeRef.current > 300) {
        setBars([0, 0, 0]);
      }
    }, 150);

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<[number, number, number]>('audio-visualizer', (event) => {
          if (!active) return;
          lastActiveTimeRef.current = Date.now();
          setBars(event.payload);
        }).then((u) => {
          if (active) unlisten = u;
          else u();
        }).catch(() => {});
      }).catch(() => {});
    }

    return () => {
      active = false;
      clearInterval(watchdog);
      if (unlisten) unlisten();
    };
  }, []);

  const hasAudio = bars[0] > 2 || bars[1] > 2 || bars[2] > 2;
  const isPlaying = isMediaPlaying || hasAudio;

  // Scale with generous dynamic range (3px minimum up to maxHeight)
  const h0 = hasAudio
    ? Math.max(3, Math.min(maxHeight, Math.round((bars[0] / 255) * maxHeight)))
    : (isPlaying ? undefined : 3);
  const h1 = hasAudio
    ? Math.max(3, Math.min(maxHeight, Math.round((bars[1] / 255) * maxHeight)))
    : (isPlaying ? undefined : 3);
  const h2 = hasAudio
    ? Math.max(3, Math.min(maxHeight, Math.round((bars[2] / 255) * maxHeight)))
    : (isPlaying ? undefined : 3);

  return (
    <div
      className={`flex items-end ${gapClass} shrink-0 select-none ${className}`}
      style={{ height: `${maxHeight + 2}px` }}
    >
      <span
        className={`${barWidthClass} rounded-full bg-emerald-400 transition-[height] duration-75 ease-out ${
          !hasAudio && isPlaying ? 'animate-wave-1' : ''
        }`}
        style={{ height: h0 !== undefined ? `${h0}px` : undefined }}
      />
      <span
        className={`${barWidthClass} rounded-full bg-sky-400 transition-[height] duration-75 ease-out ${
          !hasAudio && isPlaying ? 'animate-wave-2' : ''
        }`}
        style={{ height: h1 !== undefined ? `${h1}px` : undefined }}
      />
      <span
        className={`${barWidthClass} rounded-full bg-purple-400 transition-[height] duration-75 ease-out ${
          !hasAudio && isPlaying ? 'animate-wave-3' : ''
        }`}
        style={{ height: h2 !== undefined ? `${h2}px` : undefined }}
      />
    </div>
  );
});

EqualizerBars.displayName = 'EqualizerBars';
