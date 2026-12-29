import { useEffect, useRef, useState } from 'react';
import type { BatterySyncPayload } from '../types';

/**
 * Event-driven subscription to the Battery Health Checker bridge.
 *
 * The Rust side (`src-tauri/src/battery_sync.rs`) owns the named-pipe client
 * and re-emits every NDJSON frame as `battery-sync-update`. There is no polling
 * here: the hook only reacts to pushed events and unsubscribes on unmount.
 */

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Pill geometry budget (px). Fixed widths keep the notch from jittering. */
const BUDGET_BASE = 54;
const BUDGET_WATTAGE = 38;

export interface BatterySyncState {
  /** Latest frame, or null before the first event (or while BHC is closed). */
  payload: BatterySyncPayload | null;
  /** Wall-clock ms of the last received frame. */
  lastEventAt: number | null;
  /** Width the pill will occupy in the notch layout. */
  widthBudget: number;
}

function budgetFor(payload: BatterySyncPayload | null): number {
  if (!payload) return 0;
  const hasWattage = Math.abs(payload.wattage_w) >= 0.05;
  return hasWattage ? BUDGET_BASE + BUDGET_WATTAGE : BUDGET_BASE;
}

function stateKey(payload: BatterySyncPayload): string {
  const soc = payload.soc_percent == null ? '--' : Math.round(payload.soc_percent);
  const watts = payload.wattage_w.toFixed(1);
  return `${payload.power_state}|${soc}|${watts}|${payload.is_plugged_in}|${payload.health_percent ?? '--'}`;
}

export function useBatterySync(): BatterySyncState {
  const [payload, setPayload] = useState<BatterySyncPayload | null>(null);
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [widthBudget, setWidthBudget] = useState<number>(0);
  const lastKeyRef = useRef<string>('');
  const lastBudgetRef = useRef<number>(0);

  useEffect(() => {
    if (!isTauri) return;

    let disposed = false;
    let unlisten: (() => void) | undefined;

    const handle = (next: BatterySyncPayload) => {
      const key = stateKey(next);
      const budget = budgetFor(next);

      console.log('[NOTCH-BATTERY UI] event received', {
        power_state: next.power_state,
        soc_percent: next.soc_percent,
        wattage_w: next.wattage_w,
        is_plugged_in: next.is_plugged_in,
      });

      setPayload(next);
      setLastEventAt(Date.now());

      if (key !== lastKeyRef.current) {
        console.log(
          '[NOTCH-BATTERY UI] state transition',
          lastKeyRef.current || '(initial)',
          '->',
          key
        );
        lastKeyRef.current = key;
      }

      if (lastBudgetRef.current !== budget) {
        console.log(
          '[NOTCH-BATTERY UI] width budget update',
          `${lastBudgetRef.current}px`,
          '->',
          `${budget}px`
        );
        lastBudgetRef.current = budget;
        setWidthBudget(budget);
      }
    };

    (async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        const off = await listen<BatterySyncPayload>('battery-sync-update', (event) => {
          if (!disposed) handle(event.payload);
        });
        if (disposed) {
          off();
        } else {
          unlisten = off;
        }
      } catch (err) {
        console.warn('[NOTCH-BATTERY UI] failed to register battery-sync listener:', err);
        return;
      }

      // The webview can boot after the pipe already connected, so pull the
      // last cached frame once instead of waiting for the next transition.
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const cached = await invoke<BatterySyncPayload | null>('get_battery_sync_snapshot');
        if (!disposed && cached) {
          handle(cached);
        }
      } catch (err) {
        console.warn('[NOTCH-BATTERY UI] cached snapshot unavailable:', err);
      }
    })();

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return { payload, lastEventAt, widthBudget };
}
