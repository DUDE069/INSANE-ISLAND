import { useState, useEffect, type FC } from 'react';
import { 
  FileText, 
  CheckSquare, 
  Plus, 
  Trash2, 
  Check, 
  Save,
  Copy,
  Pin,
  Search,
  Edit3,
  X,
  BookOpen
} from 'lucide-react';
import { QuickNote } from '../../types';

interface ChecklistItem {
  id: number;
  text: string;
  is_completed: boolean;
  created_at: string;
}

export const NotesWidget: FC = () => {
  const [tab, setTab] = useState<'collection' | 'scratchpad' | 'checklist'>('collection');
  const [notesList, setNotesList] = useState<QuickNote[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newTodo, setNewTodo] = useState('');

  // Selected note for modal viewing/editing
  const [selectedNote, setSelectedNote] = useState<QuickNote | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [copiedNoteId, setCopiedNoteId] = useState<number | null>(null);

  // Load all notes from SQLite
  const loadNotes = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const list = await invoke<QuickNote[]>('get_notes_collection');
        if (list) setNotesList(list);

        const n = await invoke<string>('get_quick_notes');
        if (n !== null) setNotes(n);

        const c = await invoke<ChecklistItem[]>('get_checklist');
        if (c) setChecklist(c);
      } catch (err) {
        console.warn('Failed to load notes:', err);
      }
    } else {
      // Browser fallback
      setNotesList([
        {
          id: 1,
          title: 'Drag & Drop to Quick Notes',
          content: 'Select any text in Chrome, Discord, or Notepad and drag it directly to the notch to instantly create a persistent Quick Note.',
          is_pinned: true,
          created_at: '2026-11-01 12:00:00',
          updated_at: '2026-11-01 12:00:00',
        },
        {
          id: 2,
          title: 'Meeting Highlights',
          content: 'Discussed architecture enhancements for unified lighting, privacy access detection, and MSI Afterburner shared memory integration.',
          is_pinned: false,
          created_at: '2026-11-01 14:30:00',
          updated_at: '2026-11-01 14:30:00',
        }
      ]);
    }
  };

  useEffect(() => {
    loadNotes();

    // Listen for live note refreshes from drag & drop
    let unlisten: (() => void) | undefined;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen('notes-refresh', () => {
          loadNotes();
        }).then((u) => {
          unlisten = u;
        }).catch(() => {});
      }).catch(() => {});
    }

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const handleCopyNote = (note: QuickNote, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(note.content);
    setCopiedNoteId(note.id);
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  const handleTogglePin = async (id: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('toggle_pin_quick_note', { id });
        await loadNotes();
      } catch {}
    } else {
      setNotesList(notesList.map(n => n.id === id ? { ...n, is_pinned: !n.is_pinned } : n));
    }
  };

  const handleDeleteNote = async (id: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('delete_quick_note', { id });
        if (selectedNote?.id === id) {
          setSelectedNote(null);
        }
        await loadNotes();
      } catch {}
    } else {
      setNotesList(notesList.filter(n => n.id !== id));
      if (selectedNote?.id === id) setSelectedNote(null);
    }
  };

  const handleOpenEdit = (note: QuickNote) => {
    setSelectedNote(note);
    setEditTitle(note.title);
    setEditContent(note.content);
    setIsCreatingNew(false);
  };

  const handleStartCreateNew = () => {
    setIsCreatingNew(true);
    setSelectedNote(null);
    setEditTitle('');
    setEditContent('');
  };

  const handleSaveModal = async () => {
    if (!editContent.trim()) return;

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        if (isCreatingNew) {
          await invoke('create_quick_note', {
            title: editTitle.trim() || null,
            content: editContent.trim(),
          });
        } else if (selectedNote) {
          await invoke('update_quick_note', {
            id: selectedNote.id,
            title: editTitle.trim() || null,
            content: editContent.trim(),
          });
        }
        await loadNotes();
      } catch (err) {
        console.warn('Failed to save note:', err);
      }
    } else {
      if (isCreatingNew) {
        const newNote: QuickNote = {
          id: Date.now(),
          title: editTitle.trim() || 'Untitled Note',
          content: editContent.trim(),
          is_pinned: false,
          created_at: 'Just now',
          updated_at: 'Just now',
        };
        setNotesList([newNote, ...notesList]);
      } else if (selectedNote) {
        setNotesList(notesList.map(n => n.id === selectedNote.id ? { ...n, title: editTitle, content: editContent } : n));
      }
    }

    setSelectedNote(null);
    setIsCreatingNew(false);
  };

  // Scratchpad handler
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

  // Checklist handlers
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

  const filteredNotes = notesList.filter(n => 
    n.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    n.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-3 text-xs">
      {/* Top Tab Bar */}
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
          <button
            onClick={() => setTab('collection')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition font-medium ${
              tab === 'collection'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Quick Notes ({notesList.length})</span>
          </button>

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

        {tab === 'collection' && (
          <button
            onClick={handleStartCreateNew}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-400/30 transition font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Note</span>
          </button>
        )}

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

      {/* 1. QUICK NOTES COLLECTION TAB (Feature 3) */}
      {tab === 'collection' && (
        <div className="space-y-2.5">
          {/* Search bar */}
          <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5">
            <Search className="w-3.5 h-3.5 text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved notes or drag selected text to notch..."
              className="w-full bg-transparent border-none text-xs text-white placeholder-white/40 outline-none"
            />
          </div>

          {/* Notes Cards Grid / List */}
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {filteredNotes.length === 0 ? (
              <div className="text-center py-8 text-white/40 flex flex-col items-center gap-2">
                <BookOpen className="w-8 h-8 text-white/20" />
                <span className="text-xs">No notes found</span>
                <span className="text-[10px] text-white/30 max-w-[280px]">
                  Select text anywhere in Windows and drag it towards the notch to create a note automatically!
                </span>
              </div>
            ) : (
              filteredNotes.map((note) => (
                <div
                  key={note.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', `${note.title}\n\n${note.content}`);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => handleOpenEdit(note)}
                  className={`p-2.5 rounded-xl border transition-all cursor-grab active:cursor-grabbing group flex flex-col gap-1.5 ${
                    note.is_pinned
                      ? 'bg-amber-500/10 border-amber-500/30 hover:border-amber-400/50'
                      : 'bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      {note.is_pinned && <Pin className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />}
                      <span className="font-semibold text-white/90 truncate text-xs">
                        {note.title}
                      </span>
                    </div>

                    {/* Action buttons: Copy, Pin, Delete */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => handleCopyNote(note, e)}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-medium transition ${
                          copiedNoteId === note.id
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                            : 'bg-white/5 text-white/70 hover:text-white border-white/10 hover:bg-white/15'
                        }`}
                        title="Copy complete note to clipboard"
                      >
                        {copiedNoteId === note.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={(e) => handleTogglePin(note.id, e)}
                        className={`p-1 rounded-lg hover:bg-white/10 transition ${
                          note.is_pinned ? 'text-amber-400' : 'text-white/40 hover:text-white'
                        }`}
                        title={note.is_pinned ? 'Unpin note' : 'Pin note to top'}
                      >
                        <Pin className="w-3 h-3" />
                      </button>

                      <button
                        onClick={(e) => handleDeleteNote(note.id, e)}
                        className="p-1 rounded-lg text-white/30 hover:text-rose-400 hover:bg-rose-500/10 transition"
                        title="Delete note"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-white/70 line-clamp-2 leading-relaxed">
                    {note.content}
                  </p>

                  <div className="flex items-center justify-between text-[10px] text-white/30 pt-0.5">
                    <span>{note.content.length} characters</span>
                    <span>{note.created_at.slice(0, 16)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 2. SCRATCHPAD TAB */}
      {tab === 'scratchpad' && (
        <div className="relative">
          <textarea
            value={notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Type quick notes, ideas, or reminders here... Auto-saves as you type."
            className="w-full h-52 bg-white/5 border border-white/10 rounded-2xl p-3 text-xs text-white placeholder-white/30 outline-none focus:border-sky-400/50 transition resize-none leading-relaxed select-text"
          />
        </div>
      )}

      {/* 3. CHECKLIST TAB */}
      {tab === 'checklist' && (
        <div className="space-y-2.5">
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

      {/* MODAL / DRAWER FOR VIEWING & EDITING A NOTE (Feature 3.3) */}
      {(selectedNote !== null || isCreatingNew) && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md p-4 flex flex-col justify-between">
          <div className="space-y-3 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-bold text-white text-xs flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-sky-400" />
                <span>{isCreatingNew ? 'Create New Note' : 'View & Edit Quick Note'}</span>
              </span>
              <button
                onClick={() => { setSelectedNote(null); setIsCreatingNew(false); }}
                className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Note Title (Optional)..."
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-white/40 outline-none focus:border-sky-400 transition"
            />

            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              placeholder="Type note content here..."
              className="w-full flex-1 bg-white/5 border border-white/10 rounded-2xl p-3 text-xs text-white placeholder-white/40 outline-none focus:border-sky-400 transition resize-none leading-relaxed select-text"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10 shrink-0">
            <div className="flex items-center gap-2">
              {selectedNote && (
                <button
                  onClick={() => handleCopyNote({ ...selectedNote, content: editContent })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/10 transition text-xs font-medium"
                >
                  <Copy className="w-3.5 h-3.5 text-sky-400" />
                  <span>Copy Complete Text</span>
                </button>
              )}
              {selectedNote && (
                <button
                  onClick={() => handleDeleteNote(selectedNote.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 transition text-xs font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => { setSelectedNote(null); setIsCreatingNew(false); }}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveModal}
                disabled={!editContent.trim()}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-black font-semibold text-xs transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Note</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
