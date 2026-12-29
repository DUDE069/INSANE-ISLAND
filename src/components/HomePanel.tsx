import { useState, useEffect, type FC } from 'react';
import { 
  Sun,
  Play,
  Pause,
  Clipboard as ClipboardIcon,
  FileText,
  Plus,
  Clock,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';

export interface HomePanelProps {
  onNavigateTab?: (tab: any) => void;
  focusSeconds?: number;
  isFocusRunning?: boolean;
  onToggleFocus?: () => void;
  onSetFocusSeconds?: (s: number) => void;
  onOpenClockFocus?: () => void;
}

export const HomePanel: FC<HomePanelProps> = ({
  focusSeconds: externalFocusSeconds,
  isFocusRunning: externalIsFocusRunning,
  onToggleFocus,
  onSetFocusSeconds,
  onOpenClockFocus,
}) => {
  const [internalFocusSeconds, setInternalFocusSeconds] = useState(25 * 60);
  const [internalIsFocusRunning, setInternalIsFocusRunning] = useState(false);
  const [uptimeSecs, setUptimeSecs] = useState<number>(0);

  const focusSeconds = externalFocusSeconds !== undefined ? externalFocusSeconds : internalFocusSeconds;
  const isFocusRunning = externalIsFocusRunning !== undefined ? externalIsFocusRunning : internalIsFocusRunning;

  const setFocusSeconds = (val: number | ((prev: number) => number)) => {
    if (onSetFocusSeconds && typeof val === 'number') {
      onSetFocusSeconds(val);
    } else {
      setInternalFocusSeconds(val);
    }
  };

  const [newNoteText, setNewNoteText] = useState('');
  const [quickNotes, setQuickNotes] = useState<string[]>([]);
  const [recentClips, setRecentClips] = useState<Array<{ id: number; content: string; time: string }>>([
    { id: 1, content: 'Image · 873 × 210', time: 'now' },
    { id: 2, content: 'Image · 533 × 135', time: '2m' },
  ]);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Focus Timer countdown if running standalone without parent
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (externalFocusSeconds === undefined && internalIsFocusRunning && internalFocusSeconds > 0) {
      timer = setInterval(() => setInternalFocusSeconds((s) => Math.max(0, s - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [externalFocusSeconds, internalIsFocusRunning, internalFocusSeconds]);

  // Uptime ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setUptimeSecs((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Synchronize with Native Windows 11 Focus Session state
  useEffect(() => {
    let unlistenFocus: (() => void) | undefined;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<boolean>('windows-focus-changed', (event) => {
          setInternalIsFocusRunning(event.payload);
        }).then((u) => { unlistenFocus = u; });
      }).catch(() => {});
    }
    return () => {
      if (unlistenFocus) unlistenFocus();
    };
  }, []);

  // Load real recent clipboard items & quick notes collection if in Tauri
  useEffect(() => {
    const loadData = () => {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        import('@tauri-apps/api/core').then(({ invoke }) => {
          invoke<any>('get_system_metrics').then((m) => {
            if (m && typeof m.uptime_seconds === 'number' && m.uptime_seconds > 0) {
              setUptimeSecs(m.uptime_seconds);
            }
          }).catch(() => {});

          invoke<any[]>('get_clipboard', { query: '' }).then((items) => {
            if (items && items.length > 0) {
              setRecentClips(
                items.slice(0, 2).map((item, idx) => ({
                  id: item.id || idx,
                  content: item.content.length > 28 ? item.content.slice(0, 28) + '...' : item.content,
                  time: 'now',
                }))
              );
            }
          }).catch(() => {});

          invoke<any[]>('get_notes_collection').then((notes) => {
            if (notes && notes.length > 0) {
              setQuickNotes(notes.map((n) => n.title || n.content));
            }
          }).catch(() => {});
        });
      }
    };

    loadData();
    window.addEventListener('notes-refresh', loadData);
    return () => window.removeEventListener('notes-refresh', loadData);
  }, []);

  const handleCopy = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleAddNote = async () => {
    if (!newNoteText.trim()) return;
    const text = newNoteText.trim();
    const firstLine = text.split('\n')[0].trim();
    const title = firstLine.length > 30 ? firstLine.slice(0, 30) + '...' : firstLine;
    
    setQuickNotes([text, ...quickNotes]);
    setNewNoteText('');

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('create_quick_note', { title, content: text });
        window.dispatchEvent(new CustomEvent('notes-refresh'));
      } catch (e) {
        console.error('Failed to create quick note:', e);
      }
    }
  };

  const formatScreenTime = (totalSec: number) => {
    if (totalSec <= 0) return '<1m';
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    if (hours === 0) {
      return `${mins || 1}m`;
    }
    return `${hours}h ${mins}m`;
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-2.5 text-xs text-white/80 p-0.5">
      {/* Top Row: 3 Glance Cards (Screen Time, Weather, Focus) matching Image 2 */}
      <div className="grid grid-cols-3 gap-2">
        {/* 1. SCREEN TIME */}
        <div className="bg-white/5 rounded-2xl p-3 border border-white/10 flex flex-col justify-between">
          <div className="flex items-center gap-1.5 text-white/50 text-[10px] font-semibold tracking-wider uppercase">
            <span className="flex gap-0.5 items-end h-2.5">
              <span className="w-0.5 h-1.5 bg-white/40 rounded-full" />
              <span className="w-0.5 h-2.5 bg-white/40 rounded-full" />
              <span className="w-0.5 h-2 bg-white/40 rounded-full" />
            </span>
            <span>Screen Time</span>
          </div>

          <div className="my-1.5">
            <div className="text-xl font-bold font-mono text-white tracking-tight">{formatScreenTime(uptimeSecs)}</div>
            <div className="text-[10px] text-white/40 mt-0.5">Active session</div>
          </div>

          {/* Bar sparkline */}
          <div className="flex items-end gap-1.5 h-3 pt-1">
            {[1, 2, 3, 4, 5, 6, 7].map((barIdx) => {
              const activeBars = Math.min(Math.max(Math.ceil(uptimeSecs / 3600), 1), 7);
              const isActive = barIdx <= activeBars;
              return (
                <span
                  key={barIdx}
                  className={`w-1.5 rounded-full transition-all ${
                    isActive ? 'h-3 bg-sky-400' : 'h-1 bg-white/15'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* 2. WEATHER */}
        <div className="bg-white/5 rounded-2xl p-3 border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50 text-[10px] font-semibold tracking-wider uppercase">
            <div className="flex items-center gap-1">
              <Sun className="w-3 h-3 text-amber-400" />
              <span>Weather</span>
            </div>
            <Sun className="w-4 h-4 text-orange-400" />
          </div>

          <div className="my-1">
            <div className="text-xl font-bold font-mono text-white tracking-tight">29°</div>
            <div className="text-[10px] text-white/60 truncate">Mainly Clear · Local</div>
            <div className="text-[9px] text-white/40">H 29° · L 23°</div>
          </div>
        </div>

        {/* 3. FOCUS (Pomodoro & Windows Clock Sync) */}
        <div className="bg-white/5 rounded-2xl p-3 border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50 text-[10px] font-semibold tracking-wider uppercase">
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-sky-400" />
              <span>Focus</span>
            </div>
            <button
              onClick={async () => {
                if (onOpenClockFocus) {
                  onOpenClockFocus();
                  return;
                }
                if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
                  try {
                    const { invoke } = await import('@tauri-apps/api/core');
                    await invoke('open_focus_session');
                  } catch (e) {
                    console.error('Failed to open clock:', e);
                  }
                }
              }}
              className="text-[9px] hover:text-sky-300 text-white/50 flex items-center gap-0.5 transition"
              title="Open Windows 11 Native Clock Focus Session"
            >
              <span>Clock</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </button>
          </div>

          <div className="flex items-center justify-between my-1">
            <div>
              <div className="text-xl font-bold font-mono text-white tracking-tight">
                {formatTimer(focusSeconds)}
              </div>
              <div className="text-[10px] flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${isFocusRunning ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
                <span className={isFocusRunning ? 'text-amber-300' : 'text-emerald-400'}>
                  {isFocusRunning ? 'Focus Active' : 'Ready'}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                if (onToggleFocus) {
                  onToggleFocus();
                } else {
                  setInternalIsFocusRunning((prev) => !prev);
                }
              }}
              className={`w-8 h-8 rounded-full border flex items-center justify-center text-white transition active:scale-95 ${
                isFocusRunning
                  ? 'bg-amber-500/30 border-amber-400/50 hover:bg-amber-500/40'
                  : 'bg-white/10 hover:bg-white/20 border-white/20'
              }`}
              title={isFocusRunning ? 'Pause Focus Session' : 'Start Focus Session in Windows Clock'}
            >
              {isFocusRunning ? <Pause className="w-3.5 h-3.5 text-amber-300" /> : <Play className="w-3.5 h-3.5 ml-0.5 fill-white" />}
            </button>
          </div>

          {/* Quick Duration Presets (15m, 25m, 45m) */}
          <div className="flex items-center gap-1 mt-0.5 pt-1 border-t border-white/5">
            {[15, 25, 45].map((m) => (
              <button
                key={m}
                onClick={() => {
                  setFocusSeconds(m * 60);
                }}
                className={`px-1.5 py-0.5 text-[8.5px] rounded font-mono transition ${
                  Math.round(focusSeconds / 60) === m
                    ? 'bg-sky-500/30 text-sky-300 font-semibold border border-sky-400/40'
                    : 'text-white/40 hover:text-white hover:bg-white/5'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: 2 Wider Cards (Clipboard & Notes) matching Image 2 */}
      <div className="grid grid-cols-2 gap-2">
        {/* 4. CLIPBOARD */}
        <div className="bg-white/5 rounded-2xl p-3 border border-white/10 flex flex-col justify-between">
          <div className="flex items-center gap-1.5 text-white/50 text-[10px] font-semibold tracking-wider uppercase mb-2">
            <ClipboardIcon className="w-3 h-3 text-sky-400" />
            <span>Clipboard</span>
          </div>

          <div className="space-y-1.5">
            {recentClips.map((clip) => (
              <div
                key={clip.id}
                onClick={() => handleCopy(clip.id, clip.content)}
                className="flex items-center justify-between p-2 rounded-xl bg-black/40 hover:bg-white/10 border border-white/5 hover:border-white/15 cursor-pointer transition group"
              >
                <div className="flex items-center gap-2 truncate">
                  <div className="w-4 h-4 rounded bg-white/10 flex items-center justify-center shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-[11px] text-white/90 truncate font-mono">{clip.content}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0 text-white/40 group-hover:text-white">
                  <span className="text-[10px] text-white/30">{clip.time}</span>
                  {copiedId === clip.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 5. NOTES */}
        <div className="bg-white/5 rounded-2xl p-3 border border-white/10 flex flex-col justify-between">
          <div className="flex items-center gap-1.5 text-white/50 text-[10px] font-semibold tracking-wider uppercase mb-2">
            <FileText className="w-3 h-3 text-purple-400" />
            <span>Notes</span>
          </div>

          <div className="space-y-1.5 mb-2 max-h-20 overflow-y-auto">
            {quickNotes.length === 0 ? (
              <div className="text-[11px] text-white/40 italic py-1">No notes yet</div>
            ) : (
              quickNotes.map((note, idx) => (
                <div key={idx} className="p-1.5 rounded-lg bg-black/30 border border-white/5 text-[11px] text-white/90 truncate">
                  {note}
                </div>
              ))
            )}
          </div>

          {/* Quick Note Input */}
          <div className="flex items-center gap-1.5 bg-black/40 border border-white/15 rounded-xl px-2 py-1">
            <input
              type="text"
              value={newNoteText}
              onChange={(e) => setNewNoteText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
              placeholder="Write a note..."
              className="w-full bg-transparent border-none text-[11px] text-white placeholder-white/40 outline-none"
            />
            <button
              onClick={handleAddNote}
              className="p-1 rounded-md hover:bg-white/10 text-white/60 hover:text-white transition"
              title="Add Note"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
