export type ConsoleLogLevel = 'log' | 'info' | 'warn' | 'error';

export interface ConsoleLogEntry {
  id: string;
  timestampMs: number;
  level: ConsoleLogLevel;
  source: string;
  message: string;
}

interface BackendLogEntry {
  id: number;
  timestamp_ms: number;
  level: string;
  source: string;
  message: string;
}

type Listener = () => void;

const MAX_ENTRIES = 600;
const QUIET_COMMANDS = new Set([
  'log_debug',
  'get_backend_logs',
  'clear_backend_logs',
  'get_system_metrics',
  'set_window_size',
  'set_ignore_cursor_events',
]);

const entries: ConsoleLogEntry[] = [];
const seenBackendIds = new Set<number>();
const listeners = new Set<Listener>();
type TauriInvokeFn = (
  cmd: string,
  args?: Record<string, unknown>,
  options?: unknown
) => Promise<unknown>;

let localSeq = 0;
let initialized = false;
let rawTauriInvoke: TauriInvokeFn | null = null;

function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber render errors
    }
  });
}

function formatArg(arg: unknown): string {
  if (typeof arg === 'string') return arg;
  if (arg instanceof Error) {
    return arg.stack || `${arg.name}: ${arg.message}`;
  }
  if (arg === null) return 'null';
  if (arg === undefined) return 'undefined';
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

function normalizeLevel(raw: string): ConsoleLogLevel {
  const lower = raw.toLowerCase();
  if (lower === 'error' || lower === 'err') return 'error';
  if (lower === 'warn' || lower === 'warning') return 'warn';
  if (lower === 'info') return 'info';
  return 'log';
}

function pushEntry(entry: ConsoleLogEntry) {
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) {
    entries.splice(0, entries.length - MAX_ENTRIES);
  }
  notify();
}

export function logConsoleEvent(
  level: ConsoleLogLevel,
  source: string,
  message: string,
  timestampMs: number = Date.now()
) {
  localSeq += 1;
  pushEntry({
    id: `fe-${timestampMs}-${localSeq}`,
    timestampMs,
    level,
    source,
    message,
  });
}

function mergeBackendEntry(entry: BackendLogEntry) {
  if (seenBackendIds.has(entry.id)) return;
  seenBackendIds.add(entry.id);
  pushEntry({
    id: `be-${entry.id}`,
    timestampMs: entry.timestamp_ms || Date.now(),
    level: normalizeLevel(entry.level),
    source: `rust:${entry.source}`,
    message: entry.message,
  });
}

function isTauriEnv(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function getTauriInternals(): {
  invoke?: TauriInvokeFn;
} | null {
  if (!isTauriEnv()) return null;
  return (window as unknown as { __TAURI_INTERNALS__?: { invoke?: TauriInvokeFn } }).__TAURI_INTERNALS__ ?? null;
}

function shouldLogCommand(cmd: string): boolean {
  if (QUIET_COMMANDS.has(cmd)) return false;
  if (cmd.startsWith('plugin:')) return false;
  return true;
}

function patchWindowInvoke() {
  const internals = getTauriInternals();
  if (!internals || typeof internals.invoke !== 'function') return;
  if ((internals.invoke as { __insaneWrapped?: boolean }).__insaneWrapped) return;

  const original = internals.invoke.bind(internals);
  rawTauriInvoke = original;

  const wrapped = async (
    cmd: string,
    args?: Record<string, unknown>,
    options?: unknown
  ): Promise<unknown> => {
    const logCall = shouldLogCommand(cmd);
    if (logCall) {
      logConsoleEvent('info', 'tauri', `invoke ${cmd}`);
    }
    try {
      const result = await original(cmd, args, options);
      return result;
    } catch (err) {
      if (cmd !== 'log_debug') {
        logConsoleEvent('error', 'tauri', `invoke ${cmd} failed: ${formatArg(err)}`);
      }
      throw err;
    }
  };
  (wrapped as { __insaneWrapped?: boolean }).__insaneWrapped = true;

  try {
    internals.invoke = wrapped;
  } catch {
    // Non-writable property; tauriInvoke helper below still logs calls
  }
}

export async function tauriInvoke<T>(
  cmd: string,
  args: Record<string, unknown> = {}
): Promise<T | null> {
  if (!isTauriEnv()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const internals = getTauriInternals();
    const isWrapped = Boolean((internals?.invoke as { __insaneWrapped?: boolean } | undefined)?.__insaneWrapped);
    if (!isWrapped && shouldLogCommand(cmd)) {
      logConsoleEvent('info', 'tauri', `invoke ${cmd}`);
    }
    return await invoke<T>(cmd, args);
  } catch (err) {
    const internals = getTauriInternals();
    const isWrapped = Boolean((internals?.invoke as { __insaneWrapped?: boolean } | undefined)?.__insaneWrapped);
    if (!isWrapped && cmd !== 'log_debug') {
      logConsoleEvent('error', 'tauri', `invoke ${cmd} failed: ${formatArg(err)}`);
    }
    return null;
  }
}

async function connectBackendLogs() {
  if (!isTauriEnv()) return;

  try {
    const { listen } = await import('@tauri-apps/api/event');
    await listen<BackendLogEntry>('island-log', (event) => {
      if (event.payload) {
        mergeBackendEntry(event.payload);
      }
    });
  } catch (err) {
    logConsoleEvent('warn', 'console', `Failed to subscribe to island-log: ${formatArg(err)}`);
  }

  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const backlog = await invoke<BackendLogEntry[]>('get_backend_logs');
    if (Array.isArray(backlog)) {
      for (const item of backlog) {
        mergeBackendEntry(item);
      }
      entries.sort((a, b) => a.timestampMs - b.timestampMs);
      notify();
    }
  } catch (err) {
    logConsoleEvent('warn', 'console', `Failed to load backend backlog: ${formatArg(err)}`);
  }
}

export function initConsoleLog() {
  if (initialized) return;
  initialized = true;

  if (typeof window === 'undefined') return;

  const levels: ConsoleLogLevel[] = ['log', 'info', 'warn', 'error'];
  for (const level of levels) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      original(...args);
      const text = args.map(formatArg).join(' ');
      logConsoleEvent(level, 'ui', text);
    };
  }

  const prevOnError = window.onerror;
  window.onerror = (message, source, lineno, colno, error) => {
    const detail = error ? formatArg(error) : `${String(message)} (${source ?? 'unknown'}:${lineno ?? 0}:${colno ?? 0})`;
    logConsoleEvent('error', 'window', `Uncaught error: ${detail}`);
    if (typeof prevOnError === 'function') {
      return prevOnError(message, source, lineno, colno, error);
    }
    return false;
  };

  window.addEventListener('unhandledrejection', (event) => {
    logConsoleEvent('error', 'window', `Unhandled rejection: ${formatArg(event.reason)}`);
  });

  patchWindowInvoke();
  logConsoleEvent('info', 'boot', 'Console logger initialized at t=0');
  void connectBackendLogs();
}

export function getConsoleLogs(): ConsoleLogEntry[] {
  return [...entries];
}

export function subscribeConsoleLogs(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function clearConsoleLogs(): Promise<void> {
  entries.length = 0;
  seenBackendIds.clear();
  notify();

  if (isTauriEnv()) {
    try {
      const invokeFn = rawTauriInvoke
        ? rawTauriInvoke
        : (await import('@tauri-apps/api/core')).invoke;
      await invokeFn('clear_backend_logs');
    } catch {
      // Ignore if backend unavailable
    }
  }
  logConsoleEvent('info', 'console', 'Console cleared');
}

// Initialize immediately on module evaluation (first import in main.tsx)
initConsoleLog();
