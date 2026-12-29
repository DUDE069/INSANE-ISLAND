import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { Check, Copy, Search, Terminal, Trash2 } from 'lucide-react';
import {
  clearConsoleLogs,
  getConsoleLogs,
  subscribeConsoleLogs,
  type ConsoleLogEntry,
} from '../services/consoleLog';

type LevelFilter = 'all' | 'error' | 'warn';

function formatTime(ms: number): string {
  const d = new Date(ms);
  const hh = d.getHours().toString().padStart(2, '0');
  const mm = d.getMinutes().toString().padStart(2, '0');
  const ss = d.getSeconds().toString().padStart(2, '0');
  const mmm = d.getMilliseconds().toString().padStart(3, '0');
  return `${hh}:${mm}:${ss}.${mmm}`;
}

function levelBadge(level: ConsoleLogEntry['level']): { label: string; cls: string } {
  switch (level) {
    case 'error':
      return { label: 'ERR', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/30' };
    case 'warn':
      return { label: 'WRN', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/30' };
    case 'info':
      return { label: 'INF', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/30' };
    default:
      return { label: 'LOG', cls: 'bg-white/10 text-white/60 border-white/15' };
  }
}

export const ConsoleTab: FC = () => {
  const [logs, setLogs] = useState<ConsoleLogEntry[]>(() => getConsoleLogs());
  const [filter, setFilter] = useState<LevelFilter>('all');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [autoFollow, setAutoFollow] = useState(true);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLogs(getConsoleLogs());
    return subscribeConsoleLogs(() => {
      setLogs(getConsoleLogs());
    });
  }, []);

  const counts = useMemo(() => {
    let errors = 0;
    let warns = 0;
    for (const entry of logs) {
      if (entry.level === 'error') errors += 1;
      else if (entry.level === 'warn') warns += 1;
    }
    return { total: logs.length, errors, warns };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (filter === 'error' && entry.level !== 'error') return false;
      if (filter === 'warn' && entry.level !== 'warn') return false;
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q) ||
        entry.level.toLowerCase().includes(q)
      );
    });
  }, [logs, filter, query]);

  useEffect(() => {
    if (autoFollow && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [filtered.length, autoFollow]);

  const handleCopy = async () => {
    const text = filtered
      .map(
        (e) =>
          `[${formatTime(e.timestampMs)}] [${e.level.toUpperCase()}] [${e.source}] ${e.message}`
      )
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard write unavailable
    }
  };

  return (
    <div className="h-full flex flex-col gap-2 text-white">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white/5 border border-white/10 rounded-xl p-2 shrink-0">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'all', label: `All (${counts.total})` },
              { id: 'error', label: `Errors (${counts.errors})` },
              { id: 'warn', label: `Warnings (${counts.warns})` },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setFilter(item.id)}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-medium border transition ${
                  active
                    ? item.id === 'error'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-400/35'
                      : item.id === 'warn'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/35'
                      : 'bg-sky-500/20 text-sky-300 border-sky-400/35'
                    : 'bg-white/5 text-white/60 border-white/10 hover:text-white hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 flex-1 min-w-[150px] max-w-[230px]">
          <div className="relative flex-1">
            <Search className="w-3 h-3 text-white/40 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search logs..."
              className="w-full pl-6 pr-2 py-1 rounded-lg bg-black/40 border border-white/10 text-[11px] text-white placeholder:text-white/35 focus:outline-none focus:border-sky-400/50"
            />
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setAutoFollow((prev) => !prev)}
            className={`px-2 py-1 rounded-lg text-[10.5px] font-medium border transition ${
              autoFollow
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                : 'bg-white/5 text-white/50 border-white/10 hover:text-white'
            }`}
            title="Toggle auto-scroll to newest log"
          >
            Tail
          </button>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] bg-white/5 hover:bg-white/15 text-white/75 hover:text-white border border-white/10 transition"
            title="Copy filtered logs"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            onClick={() => void clearConsoleLogs()}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/25 transition"
            title="Clear console logs"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Log Stream */}
      <div
        ref={listRef}
        className="flex-1 min-h-0 overflow-y-auto rounded-xl bg-black/55 border border-white/10 p-2 font-mono text-[10.5px] space-y-1"
      >
        {filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-white/35 py-10">
            <Terminal className="w-7 h-7 mb-2 stroke-1 text-white/20" />
            <span>No matching console entries</span>
          </div>
        ) : (
          filtered.map((entry) => {
            const badge = levelBadge(entry.level);
            return (
              <div
                key={entry.id}
                className="flex items-start gap-1.5 leading-snug px-1.5 py-0.5 rounded hover:bg-white/[0.04]"
              >
                <span className="text-white/35 shrink-0 select-none">
                  {formatTime(entry.timestampMs)}
                </span>
                <span
                  className={`px-1 rounded text-[9px] font-semibold border shrink-0 select-none ${badge.cls}`}
                >
                  {badge.label}
                </span>
                <span className="text-sky-300/75 shrink-0">[{entry.source}]</span>
                <span
                  className={`break-all whitespace-pre-wrap ${
                    entry.level === 'error'
                      ? 'text-rose-200'
                      : entry.level === 'warn'
                      ? 'text-amber-200'
                      : 'text-white/85'
                  }`}
                >
                  {entry.message}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
