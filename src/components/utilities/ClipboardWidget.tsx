import { useState, useEffect, type FC } from 'react';
import { 
  Clipboard, 
  Search, 
  Pin, 
  Trash2, 
  Copy, 
  Check, 
  Code2, 
  Link2, 
  FileText,
  ShieldAlert
} from 'lucide-react';

export interface ClipboardItem {
  id: number;
  content: string;
  content_type: string;
  is_pinned: boolean;
  created_at: string;
}

interface ClipboardWidgetProps {
  onCopy?: (text: string) => void;
}

export const ClipboardWidget: FC<ClipboardWidgetProps> = () => {
  const [items, setItems] = useState<ClipboardItem[]>([]);
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Load items from local or Tauri
  useEffect(() => {
    async function load() {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const res = await invoke<ClipboardItem[]>('get_clipboard', { search: search || null });
          if (res) setItems(res);
        } catch {}
      } else {
        // Fallback for browser mock
        const sampleItems: ClipboardItem[] = [
          { id: 1, content: 'https://vayli.in/features/', content_type: 'url', is_pinned: true, created_at: 'Just now' },
          { id: 2, content: 'const spring = { stiffness: 450, damping: 32 };', content_type: 'code', is_pinned: false, created_at: '5m ago' },
          { id: 3, content: 'Review quarterly release milestones with team.', content_type: 'text', is_pinned: false, created_at: '12m ago' },
        ];
        if (search) {
          setItems(sampleItems.filter(i => i.content.toLowerCase().includes(search.toLowerCase())));
        } else {
          setItems(sampleItems);
        }
      }
    }
    load();
  }, [search]);

  const handleCopy = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleTogglePin = async (id: number) => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('toggle_pin_clipboard', { id });
      const res = await invoke<ClipboardItem[]>('get_clipboard', { search: search || null });
      if (res) setItems(res);
    } else {
      setItems(items.map(item => item.id === id ? { ...item, is_pinned: !item.is_pinned } : item));
    }
  };

  const handleDelete = async (id: number) => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('delete_clipboard', { id });
      setItems(items.filter(item => item.id !== id));
    } else {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const handleClear = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('clear_clipboard');
      const res = await invoke<ClipboardItem[]>('get_clipboard', { search: null });
      if (res) setItems(res);
    } else {
      setItems(items.filter(i => i.is_pinned));
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'url': return <Link2 className="w-3.5 h-3.5 text-sky-400" />;
      case 'code': return <Code2 className="w-3.5 h-3.5 text-purple-400" />;
      default: return <FileText className="w-3.5 h-3.5 text-white/60" />;
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Search Bar & Clear Action */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5">
          <Search className="w-3.5 h-3.5 text-white/40" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clipboard snippets..."
            className="w-full bg-transparent border-none text-xs text-white placeholder-white/40 outline-none"
          />
        </div>

        <button
          onClick={handleClear}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 transition text-[11px] font-medium shrink-0"
          title="Clear all non-pinned items"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Wipe</span>
        </button>
      </div>

      {/* Sensitive Data Notice (Feature 57) */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-300">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span>Sensitive filter active: Passwords, tokens & private keys are automatically filtered.</span>
      </div>

      {/* Snippets List */}
      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <div className="text-center py-6 text-white/40 flex flex-col items-center gap-1.5">
            <Clipboard className="w-6 h-6 text-white/20" />
            <span>No clipboard snippets found</span>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', item.content);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              className={`p-2.5 rounded-xl border transition-all flex items-start justify-between gap-2.5 group cursor-grab active:cursor-grabbing ${
                item.is_pinned
                  ? 'bg-amber-500/10 border-amber-500/30'
                  : 'bg-white/5 border-white/5 hover:border-white/15 hover:bg-white/10'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <div className="mt-0.5 shrink-0">{getIcon(item.content_type)}</div>
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-white/90 text-[11px] truncate select-text">
                    {item.content}
                  </div>
                  <div className="text-[10px] text-white/40 mt-0.5 flex items-center gap-2">
                    <span className="capitalize">{item.content_type}</span>
                    <span>·</span>
                    <span>{item.created_at}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => handleCopy(item.id, item.content)}
                  className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition"
                  title="Copy to clipboard"
                >
                  {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => handleTogglePin(item.id)}
                  className={`p-1 rounded-lg hover:bg-white/10 transition ${
                    item.is_pinned ? 'text-amber-400' : 'text-white/40 hover:text-white'
                  }`}
                  title={item.is_pinned ? 'Unpin' : 'Pin snippet'}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(item.id)}
                  className="p-1 rounded-lg hover:bg-white/10 text-white/40 hover:text-rose-400 transition"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
