import { type CSSProperties, type FC } from 'react';
import { motion, type Transition } from 'framer-motion';
import type {
  AssistantSpeaker,
  AssistantState,
  InsaneBridgeWidgets,
} from '../hooks/useInsaneBridge';

export interface AssistantFaceProps {
  state: AssistantState;
  speaker: AssistantSpeaker;
  audioLevel: number;
  statusText?: string;
}

/** Compact spring for state changes (transform-only, GPU friendly). */
const SPRING: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 26,
  mass: 0.7,
};

const EYE_COLORS: Record<AssistantState, string> = {
  idle: '#E0F2FE',
  ready: '#E0F2FE',
  listening: '#38BDF8',
  thinking: '#818CF8',
  acting: '#34D399',
  speaking: '#22D3EE',
  error: '#FB7185',
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

// Locked compact face geometry: both slots occupy an exact 18px x 12px box so
// the notch bar never shifts, squeezes or changes height while connected.
const FACE_BOX_WIDTH = 18;
const FACE_BOX_HEIGHT = 12;

const EYE_WIDTH = 4.5;
const EYE_HEIGHT = 9;
const EYE_GAP = 4;

/**
 * Left-slot LED eyes. Rendered inline inside the existing notch bar.
 * Fixed 18x12 box; two 4.5x9 capsules with 4px gap centered inside.
 * Pure transform animations (scale / scaleY / x / y), no layout thrash.
 */
export const AssistantEyes: FC<AssistantFaceProps> = ({ state, audioLevel }) => {
  const color = EYE_COLORS[state] ?? EYE_COLORS.idle;
  const level = clamp(audioLevel, 0, 1);

  let animate: Record<string, number | number[]>;
  let transition: Transition;

  switch (state) {
    case 'listening':
      // Attentive sky-blue eyes.
      animate = { scale: 1, scaleX: 1, scaleY: 1.05, x: 0, y: 0, opacity: 1 };
      transition = SPRING;
      break;
    case 'thinking':
      // Squinted indigo-violet eyes scanning left/right.
      animate = { scale: 1, scaleX: 1, scaleY: 0.65, x: [-1.5, 1.5, -1.5], y: 0, opacity: 1 };
      transition = {
        scaleY: SPRING,
        x: { duration: 1.25, repeat: Infinity, ease: 'easeInOut' },
      };
      break;
    case 'acting':
      // Emerald-teal focused squint.
      animate = { scale: 1, scaleX: 1, scaleY: 0.78, x: 0, y: 0, opacity: 1 };
      transition = SPRING;
      break;
    case 'speaking': {
      // Electric-cyan gentle bounce synced to the live audio level (within 12px box).
      const bounce = 0.35 + level * 0.75;
      animate = {
        scale: 1,
        scaleX: 1,
        scaleY: [0.94, 0.94 + level * 0.12, 0.94],
        x: 0,
        y: [0, -bounce, 0],
        opacity: 1,
      };
      transition = {
        duration: 0.34 + (1 - level) * 0.08,
        repeat: Infinity,
        ease: 'easeInOut',
      };
      break;
    }
    case 'error':
      // Quick coral-red pulse; the bridge auto-resets to normal shortly after.
      animate = {
        scale: 1,
        scaleX: [1, 1.04, 1],
        scaleY: [1, 0.42, 1],
        x: 0,
        y: 0,
        opacity: [1, 0.74, 1],
      };
      transition = { duration: 0.55, repeat: Infinity, ease: 'easeInOut' };
      break;
    case 'ready':
    case 'idle':
    default:
      // Calm soft cyan-white idle eyes with a slow blink every ~4.2s.
      animate = { scale: 1, scaleX: 1, scaleY: [1, 0.1, 1], x: 0, y: 0, opacity: 1 };
      transition = {
        scaleY: {
          duration: 0.13,
          repeat: Infinity,
          repeatDelay: 4.1,
          ease: 'easeInOut',
        },
      };
      break;
  }

  const eyeStyle: CSSProperties = {
    display: 'block',
    width: EYE_WIDTH,
    height: EYE_HEIGHT,
    borderRadius: 999,
    flexShrink: 0,
    backgroundColor: color,
    boxShadow: `0 0 3px ${color}, 0 0 6px ${color}88`,
    transformOrigin: 'center center',
    willChange: 'transform, opacity',
  };

  return (
    <div
      className="flex shrink-0 items-center justify-center"
      style={{
        width: FACE_BOX_WIDTH,
        height: FACE_BOX_HEIGHT,
        minWidth: FACE_BOX_WIDTH,
        maxWidth: FACE_BOX_WIDTH,
        minHeight: FACE_BOX_HEIGHT,
        maxHeight: FACE_BOX_HEIGHT,
        gap: EYE_GAP,
        overflow: 'visible',
      }}
      aria-hidden="true"
    >
      <motion.span animate={animate} transition={transition} style={eyeStyle} />
      <motion.span animate={animate} transition={transition} style={eyeStyle} />
    </div>
  );
};

const WAVE_BAR_COUNT = 5;
const WAVE_BAR_WIDTH = 2;
const WAVE_BAR_GAP = 1.5;
const WAVE_MAX_HEIGHT = 12; // never exceeds the 12px face box
const WAVE_MULTIPLIERS = [0.5, 0.84, 1, 0.76, 0.46] as const;
const WAVE_GRADIENT = 'linear-gradient(180deg, #22D3EE 0%, #A78BFA 100%)';

/**
 * Right-slot 5-bar sound wave. Fixed 18x12 box with 5 slim 2px bars and a
 * 1.5px gap. Animated STRICTLY through GPU `transform: scaleY(...)`
 * (fixed dimensions, transform-origin center, max height 12px).
 * Quiet/idle renders plain static micro-dots (no motion components mounted).
 */
export const AssistantWave: FC<AssistantFaceProps> = ({ state, speaker, audioLevel }) => {
  const userActive = speaker === 'user' || state === 'listening';
  const assistantActive = speaker === 'assistant' || state === 'speaking';
  const active = userActive || assistantActive;
  const level = clamp(audioLevel, 0, 1);

  const containerStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: WAVE_BAR_GAP,
    height: FACE_BOX_HEIGHT,
    width: FACE_BOX_WIDTH,
    minWidth: FACE_BOX_WIDTH,
    maxWidth: FACE_BOX_WIDTH,
    minHeight: FACE_BOX_HEIGHT,
    maxHeight: FACE_BOX_HEIGHT,
    flexShrink: 0,
    overflow: 'hidden',
  };

  if (!active) {
    // Quiet/idle rest: dim micro-dots, scaleY 0.18, opacity 0.25, zero animation frames.
    return (
      <div style={containerStyle} aria-hidden="true">
        {Array.from({ length: WAVE_BAR_COUNT }, (_, i) => (
          <span
            key={i}
            style={{
              display: 'block',
              width: WAVE_BAR_WIDTH,
              height: WAVE_MAX_HEIGHT,
              borderRadius: 999,
              flexShrink: 0,
              backgroundColor: '#E0F2FE',
              opacity: 0.25,
              transform: 'scaleY(0.18)',
              transformOrigin: 'center center',
            }}
          />
        ))}
      </div>
    );
  }

  const barBackground = userActive ? '#38BDF8' : WAVE_GRADIENT;

  return (
    <div style={containerStyle} aria-hidden="true">
      {Array.from({ length: WAVE_BAR_COUNT }, (_, i) => {
        const base = clamp((0.24 + level * 0.78) * WAVE_MULTIPLIERS[i], 0.12, 1);
        const low = Math.max(0.1, base * (0.4 + i * 0.04));
        const mid = base * 0.66;
        const high = Math.min(1, base * 0.95);
        return (
          <motion.span
            key={i}
            style={{
              display: 'block',
              width: WAVE_BAR_WIDTH,
              height: WAVE_MAX_HEIGHT,
              borderRadius: 999,
              flexShrink: 0,
              background: barBackground,
              transformOrigin: 'center center',
              willChange: 'transform',
            }}
            animate={{ scaleY: [low, base, mid, high, low] }}
            transition={{
              duration: 0.32 + i * 0.05,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: i * 0.025,
            }}
          />
        );
      })}
    </div>
  );
};

function formatTimerShort(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Compact live telemetry chip (thermal alert -> timer -> alarm -> volume).
 * Renders null when no widget is active so idle CPU/GPU cost stays zero.
 */
export const AssistantWidgetChip: FC<{ widgets?: InsaneBridgeWidgets }> = ({ widgets }) => {
  if (!widgets) return null;

  if (widgets.thermal?.alert) {
    const label =
      widgets.thermal.cpu_c != null
        ? `${Math.round(widgets.thermal.cpu_c)}°C`
        : widgets.thermal.battery_pct != null
          ? `${widgets.thermal.battery_pct}%`
          : 'HOT';
    return (
      <div
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-rose-400/40 bg-rose-500/20 text-[9px] font-mono leading-none text-rose-200 max-w-[88px] truncate select-none shrink-0 whitespace-nowrap"
        title={`Thermal/Power Alert (${label})`}
      >
        <span>!</span>
        <span className="truncate">{label}</span>
      </div>
    );
  }

  if (widgets.timer) {
    const text = formatTimerShort(widgets.timer.remaining_sec);
    return (
      <div
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/20 text-[9px] font-mono leading-none text-amber-200 max-w-[88px] truncate select-none shrink-0 whitespace-nowrap"
        title={`${widgets.timer.label ?? 'Timer'}: ${text}`}
      >
        <span>T</span>
        <span className="truncate">{text}</span>
      </div>
    );
  }

  if (widgets.alarm) {
    const compact = widgets.alarm.target_time.replace(/\s+/g, '').slice(0, 8);
    return (
      <div
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-violet-400/35 bg-violet-500/20 text-[9px] font-mono leading-none text-violet-200 max-w-[88px] truncate select-none shrink-0 whitespace-nowrap"
        title={`${widgets.alarm.label ?? 'Alarm'}: ${widgets.alarm.target_time}`}
      >
        <span>A</span>
        <span className="truncate">{compact}</span>
      </div>
    );
  }

  if (widgets.volume_pct !== undefined) {
    return (
      <div
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-cyan-400/35 bg-cyan-500/20 text-[9px] font-mono leading-none text-cyan-200 max-w-[72px] truncate select-none shrink-0 whitespace-nowrap"
        title={`Volume: ${widgets.volume_pct}%`}
      >
        <span>V</span>
        <span>{widgets.volume_pct}%</span>
      </div>
    );
  }

  return null;
};
