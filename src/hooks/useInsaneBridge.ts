import { useEffect, useState } from 'react';

export type AssistantState =
  | 'idle'
  | 'ready'
  | 'listening'
  | 'thinking'
  | 'acting'
  | 'speaking'
  | 'error';

export type AssistantSpeaker = 'none' | 'user' | 'assistant';

export interface AssistantTimerWidget {
  remaining_sec: number;
  label?: string;
}

export interface AssistantAlarmWidget {
  target_time: string;
  label?: string;
}

export interface AssistantThermalWidget {
  cpu_c?: number | null;
  battery_pct?: number | null;
  alert?: boolean;
}

export interface InsaneBridgeWidgets {
  timer?: AssistantTimerWidget;
  alarm?: AssistantAlarmWidget;
  volume_pct?: number;
  thermal?: AssistantThermalWidget;
}

export interface InsaneBridgeSnapshot {
  connected: boolean;
  state: AssistantState;
  speaker: AssistantSpeaker;
  audioLevel: number;
  statusText: string;
  widgets?: InsaneBridgeWidgets;
}

export const INSANE_FACE_WS_URL = 'ws://127.0.0.1:8765/insane-face';

const OFFLINE_SNAPSHOT: InsaneBridgeSnapshot = {
  connected: false,
  state: 'idle',
  speaker: 'none',
  audioLevel: 0,
  statusText: '',
};

/** Silent reconnect cadence: 1s -> 2s -> 5s -> max 15s. */
const BACKOFF_MS = [1000, 2000, 5000, 15000] as const;

const VALID_STATES = new Set<string>([
  'idle', 'ready', 'listening', 'thinking', 'acting', 'speaking', 'error',
]);
const VALID_SPEAKERS = new Set<string>(['none', 'user', 'assistant']);

function parseWidgets(raw: unknown): InsaneBridgeWidgets | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const out: InsaneBridgeWidgets = {};

  if (src.timer && typeof src.timer === 'object') {
    const t = src.timer as Record<string, unknown>;
    const rem = Number(t.remaining_sec);
    if (Number.isFinite(rem) && rem >= 0) {
      out.timer = {
        remaining_sec: Math.floor(rem),
        label: typeof t.label === 'string' ? t.label.slice(0, 32) : undefined,
      };
    }
  }
  if (src.alarm && typeof src.alarm === 'object') {
    const a = src.alarm as Record<string, unknown>;
    if (typeof a.target_time === 'string' && a.target_time.trim().length > 0) {
      out.alarm = {
        target_time: a.target_time.trim().slice(0, 24),
        label: typeof a.label === 'string' ? a.label.slice(0, 32) : undefined,
      };
    }
  }
  if (src.volume_pct !== undefined && src.volume_pct !== null) {
    const v = Number(src.volume_pct);
    if (Number.isFinite(v)) {
      out.volume_pct = Math.min(100, Math.max(0, Math.round(v)));
    }
  }
  if (src.thermal && typeof src.thermal === 'object') {
    const th = src.thermal as Record<string, unknown>;
    const cpu = th.cpu_c !== undefined && th.cpu_c !== null ? Number(th.cpu_c) : null;
    const bat = th.battery_pct !== undefined && th.battery_pct !== null ? Number(th.battery_pct) : null;
    out.thermal = {
      cpu_c: cpu !== null && Number.isFinite(cpu) ? Math.round(cpu * 10) / 10 : null,
      battery_pct: bat !== null && Number.isFinite(bat) ? Math.min(100, Math.max(0, Math.round(bat))) : null,
      alert: Boolean(th.alert),
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function parseSnapshot(raw: string): InsaneBridgeSnapshot | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  const state = typeof obj.state === 'string' && VALID_STATES.has(obj.state)
    ? (obj.state as AssistantState)
    : 'idle';
  const speaker = typeof obj.speaker === 'string' && VALID_SPEAKERS.has(obj.speaker)
    ? (obj.speaker as AssistantSpeaker)
    : 'none';
  const numericLevel = typeof obj.audio_level === 'number'
    ? obj.audio_level
    : Number(obj.audio_level);
  const audioLevel = Number.isFinite(numericLevel)
    ? Math.min(1, Math.max(0, Math.round(numericLevel * 1000) / 1000))
    : 0;
  const statusText = typeof obj.status_text === 'string'
    ? obj.status_text.slice(0, 120)
    : '';
  const widgets = parseWidgets(obj.widgets);

  if (state === 'idle') {
    return {
      connected: true,
      state: 'idle',
      speaker: 'none',
      audioLevel: 0,
      statusText: '',
      ...(widgets ? { widgets } : {}),
    };
  }
  return {
    connected: true,
    state,
    speaker,
    audioLevel,
    statusText,
    ...(widgets ? { widgets } : {}),
  };
}

function sameWidgets(a?: InsaneBridgeWidgets, b?: InsaneBridgeWidgets): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    a.volume_pct === b.volume_pct &&
    a.timer?.remaining_sec === b.timer?.remaining_sec &&
    a.timer?.label === b.timer?.label &&
    a.alarm?.target_time === b.alarm?.target_time &&
    a.alarm?.label === b.alarm?.label &&
    a.thermal?.cpu_c === b.thermal?.cpu_c &&
    a.thermal?.battery_pct === b.thermal?.battery_pct &&
    a.thermal?.alert === b.thermal?.alert
  );
}

function sameSnapshot(a: InsaneBridgeSnapshot, b: InsaneBridgeSnapshot): boolean {
  return (
    a.connected === b.connected &&
    a.state === b.state &&
    a.speaker === b.speaker &&
    a.audioLevel === b.audioLevel &&
    a.statusText === b.statusText &&
    sameWidgets(a.widgets, b.widgets)
  );
}

/**
 * Connects to the local INSANE Assistant WebSocket bridge.
 *
 * Offline is a normal state: no console output, no thrown errors, silent
 * exponential backoff, and an idle snapshot that unmounts the AssistantFace.
 */
export function useInsaneBridge(): InsaneBridgeSnapshot {
  const [snapshot, setSnapshot] = useState<InsaneBridgeSnapshot>(OFFLINE_SNAPSHOT);

  useEffect(() => {
    if (typeof WebSocket === 'undefined') return;

    let disposed = false;
    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const update = (next: InsaneBridgeSnapshot) => {
      if (disposed) return;
      setSnapshot((prev) => (sameSnapshot(prev, next) ? prev : next));
    };

    const scheduleReconnect = () => {
      if (disposed || retryTimer !== null) return;
      const delay = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
      attempt += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        connect();
      }, delay);
    };

    const connect = () => {
      if (disposed) return;
      let ws: WebSocket;
      try {
        ws = new WebSocket(INSANE_FACE_WS_URL);
      } catch {
        scheduleReconnect();
        return;
      }
      socket = ws;

      ws.onopen = () => {
        if (disposed || socket !== ws) {
          try { ws.close(); } catch { /* silent */ }
          return;
        }
        attempt = 0;
        setSnapshot((prev) => {
          const next = { ...prev, connected: true };
          return sameSnapshot(prev, next) ? prev : next;
        });
      };

      ws.onmessage = (event: MessageEvent) => {
        if (disposed || socket !== ws) return;
        if (typeof event.data !== 'string') return;
        const parsed = parseSnapshot(event.data);
        if (parsed) update(parsed);
      };

      ws.onerror = () => {
        // Offline bridges are expected; never log or surface an error UI.
        try { ws.close(); } catch { /* silent */ }
      };

      ws.onclose = () => {
        if (socket === ws) socket = null;
        if (disposed) return;
        update(OFFLINE_SNAPSHOT);
        scheduleReconnect();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      const ws = socket;
      socket = null;
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        try { ws.close(); } catch { /* silent */ }
      }
    };
  }, []);

  return snapshot;
}
