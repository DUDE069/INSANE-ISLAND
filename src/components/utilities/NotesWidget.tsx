import { useState, useEffect, type FC } from 'react';
import { 
  FileText, 
  CheckSquare, 
  Plus, 
  Trash2, 
  Check, 
  Save
} from 'lucide-react';

interface ChecklistItem {
  id: number;
  text: string;
  is_completed: boolean;
  created_at: string;
}

export const NotesWidget: FC = () => {
  const [tab, setTab] = useState<'scratchpad' | 'checklist'>('scratchpad');
  const [notes, setNotes] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newTodo, setNewTodo] = useState('');

  // Load notes and checklist
  useEffect(() => {
    async function load() {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const n = await invoke<string>('get_quick_notes');
          if (n !== null) setNotes(n);
          const c = await invoke<ChecklistItem[]>('get_checklist');
          if (c) setChecklist(c);
        } catch {}
      } else {
        const localNotes = localStorage.getItem('rea_notes') || 'Quick scratchpad notes live here...\nAuto-saves as you type.';
        setNotes(localNotes);
        setChecklist([
          { id: 1, text: 'Review Phase 2 utility milestones', is_completed: true, created_at: 'Today' },
          { id: 2, text: 'Calibrate unit converter presets', is_completed: false, created_at: 'Today' },
          { id: 3, text: 'Test screen click-through passthrough', is_completed: false, created_at: 'Today' },
        ]);
      }
    }
    load();
  }, []);

  // Save notes on typing with debounce
  const handleNotesChange = (val: string) => {
    setNotes(val);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 1500);

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/core').then(({ invoke }) => {
        invoke('save_quick_notes', { content: val });
      });
    } else {
      localStorage.setItem('rea_notes', val);
    }
  };

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodo.trim()) return;

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      const id = await invoke<number>('add_checklist', { text: newTodo.trim() });
      setChecklist([{ id: id || Date.now(), text: newTodo.trim(), is_completed: false, created_at: 'Just now' }, ...checklist]);
    } else {
      setChecklist([{ id: Date.now(), text: newTodo.trim(), is_completed: false, created_at: 'Just now' }, ...checklist]);
    }
    setNewTodo('');
  };

  const handleToggleTodo = async (id: number, current: boolean) => {
    const updated = !current;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('toggle_checklist', { id, isCompleted: updated });
    }
    setChecklist(checklist.map(item => item.id === id ? { ...item, is_completed: updated } : item));
  };

  const handleDeleteTodo = async (id: number) => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('delete_checklist', { id });
    }
    setChecklist(checklist.filter(item => item.id !== id));
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Tab Selector */}
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
          <button
            onClick={() => setTab('scratchpad')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition font-medium ${
              tab === 'scratchpad'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Scratchpad</span>
          </button>

          <button
            onClick={() => setTab('checklist')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition font-medium ${
              tab === 'checklist'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Checklist</span>
          </button>
        </div>

        {tab === 'scratchpad' && (
          <div className="flex items-center gap-1 text-[11px] text-white/40">
            {isSaved ? (
              <span className="flex items-center gap-1 text-emerald-400">
                <Check className="w-3 h-3" /> Auto-saved
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <Save className="w-3 h-3" /> Synced to SQLite
              </span>
            )}
          </div>
        )}
      </div>

      {/* Scratchpad Tab */}
      {tab === 'scratchpad' && (
        <div className="relative">
          <textarea
            value={notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Type quick notes, ideas, or reminders here..."
            className="w-full h-52 bg-white/5 border border-white/10 rounded-2xl p-3 text-xs text-white placeholder-white/30 outline-none focus:border-sky-400/50 transition resize-none leading-relaxed select-text"
          />
        </div>
      )}

      {/* Checklist Tab */}
      {tab === 'checklist' && (
        <div className="space-y-2.5">
          {/* Add Todo Input */}
          <form onSubmit={handleAddTodo} className="flex items-center gap-2">
            <input
              type="text"
              value={newTodo}
              onChange={(e) => setNewTodo(e.target.value)}
              placeholder="Add new task..."
              className="flex-1 bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-white/40 outline-none focus:border-sky-400 transition"
            />
            <button
              type="submit"
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-semibold text-xs transition shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          {/* Checklist Items */}
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {checklist.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition group"
              >
                <label className="flex items-center gap-2.5 flex-1 cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={item.is_completed}
                    onChange={() => handleToggleTodo(item.id, item.is_completed)}
                    className="w-4 h-4 accent-sky-400 rounded cursor-pointer shrink-0"
                  />
                  <span
                    className={`text-xs select-text truncate ${
                      item.is_completed ? 'line-through text-white/40' : 'text-white/90'
                    }`}
                  >
                    {item.text}
                  </span>
                </label>
                <button
                  onClick={() => handleDeleteTodo(item.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-white/30 hover:text-rose-400 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
