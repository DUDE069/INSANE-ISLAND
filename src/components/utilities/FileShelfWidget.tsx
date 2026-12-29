import { useState, useEffect, useRef, type FC, type DragEvent } from 'react';
import { FolderDown, File, Trash2, Copy, Check } from 'lucide-react';

export interface ParkedFile {
  id: string;
  name: string;
  path: string;
  size: string;
  type: string;
}

export const FileShelfWidget: FC = () => {
  const [files, setFiles] = useState<ParkedFile[]>(() => {
    try {
      const saved = localStorage.getItem('insane_notch_fileshelf');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [isDragging, setIsDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const unlistenRef = useRef<(() => void) | null>(null);

  // Save to localStorage whenever files change
  useEffect(() => {
    try {
      localStorage.setItem('insane_notch_fileshelf', JSON.stringify(files));
    } catch {}
  }, [files]);

  // Synchronize from localStorage when external drops occur
  useEffect(() => {
    const handleSync = () => {
      try {
        const saved = localStorage.getItem('insane_notch_fileshelf');
        if (saved) setFiles(JSON.parse(saved));
      } catch {}
    };
    window.addEventListener('fileshelf-refresh', handleSync);
    return () => window.removeEventListener('fileshelf-refresh', handleSync);
  }, []);

  // Inbound Drop Target: Tauri Native Drag-Drop Bridge
  useEffect(() => {
    let active = true;

    async function setupNativeDrop() {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { getCurrentWebview } = await import('@tauri-apps/api/webview');
          const unlisten = await getCurrentWebview().onDragDropEvent((event) => {
            if (!active) return;
            const payload = event.payload;
            if (payload.type === 'enter' || payload.type === 'over') {
              setIsDragging(true);
            } else if (payload.type === 'leave') {
              setIsDragging(false);
            } else if (payload.type === 'drop') {
              setIsDragging(false);
              if (payload.paths && payload.paths.length > 0) {
                const newItems: ParkedFile[] = payload.paths.map((filePath) => {
                  const parts = filePath.split(/[/\\]/);
                  const name = parts[parts.length - 1] || 'File';
                  const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() : 'file';
                  return {
                    id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                    name,
                    path: filePath,
                    size: 'Ready',
                    type: ext || 'file',
                  };
                });
                setFiles((prev) => [...newItems, ...prev]);
              }
            }
          });
          unlistenRef.current = unlisten;
        } catch (e) {
          console.warn('Native drag-drop setup failed:', e);
        }
      }
    }

    setupNativeDrop();

    return () => {
      active = false;
      if (unlistenRef.current) {
        unlistenRef.current();
        unlistenRef.current = null;
      }
    };
  }, []);

  // HTML5 Drop Target Fallback (Within WebView2)
  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const newFiles: ParkedFile[] = Array.from(e.dataTransfer.files).map((f) => {
        // In WebView2, File objects may contain a path property
        const filePath = (f as any).path || f.name;
        return {
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: f.name,
          path: filePath,
          size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
          type: f.type || 'file',
        };
      });
      setFiles((prev) => [...newFiles, ...prev]);
    }
  };

  // Drag Source (Outbound): Native Windows OLE DoDragDrop Bridge
  const handleStartNativeDrag = async (file: ParkedFile, e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('start_file_drag', { paths: [file.path] });
      } catch (err) {
        console.warn('start_file_drag invoke failed:', err);
      }
    }
  };

  const handleRemove = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-3 text-xs select-none">
      {/* Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-2xl p-4 text-center transition-all ${
          isDragging
            ? 'border-sky-400 bg-sky-500/15 scale-[1.01] shadow-[0_0_20px_rgba(56,189,248,0.25)]'
            : 'border-white/15 bg-white/5 hover:border-white/25'
        }`}
      >
        <FolderDown className={`w-6 h-6 mx-auto mb-1.5 transition-transform duration-200 ${isDragging ? 'text-sky-300 scale-110' : 'text-sky-400'}`} />
        <div className="font-semibold text-white/95 text-xs">
          {isDragging ? 'Release to Park File' : 'Drop files here to park them'}
        </div>
        <div className="text-[10px] text-white/45 mt-0.5">
          Drag files from Explorer into this shelf, or drag parked files out to any application
        </div>
      </div>

      {/* Parked Files List */}
      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {files.length === 0 ? (
          <div className="text-center py-5 text-white/30 text-xs">Shelf is currently empty</div>
        ) : (
          files.map((file) => (
            <div
              key={file.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'copyMove';
                e.dataTransfer.setData('text/plain', file.path);
                e.dataTransfer.setData('text/uri-list', `file:///${file.path.replace(/\\/g, '/')}`);
                handleStartNativeDrag(file, e as unknown as React.MouseEvent);
              }}
              className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5 hover:border-sky-400/40 hover:bg-sky-500/10 cursor-grab active:cursor-grabbing transition group"
              title={`${file.path}\n(Drag to Explorer, Discord, or any app)`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <File className="w-4 h-4 text-sky-400 shrink-0 group-hover:text-sky-300 transition" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-white/90 truncate leading-tight">{file.name}</div>
                  <div className="text-[9px] text-white/40 truncate font-mono mt-0.5" title={file.path}>
                    {file.path}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0 ml-2">
                <button
                  onClick={async (e) => {
                    e.stopPropagation();
                    try {
                      await navigator.clipboard.writeText(file.path);
                      setCopiedId(file.id);
                      setTimeout(() => setCopiedId(null), 1800);
                    } catch {}
                  }}
                  className="p-1 rounded-lg hover:bg-white/10 text-white/40 hover:text-sky-300 transition"
                  title="Copy path to clipboard"
                >
                  {copiedId === file.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <span className="text-[9px] text-white/40 font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/5">
                  {file.size}
                </span>
                <button
                  onClick={(e) => handleRemove(file.id, e)}
                  className="p-1 rounded-lg hover:bg-rose-500/20 text-white/40 hover:text-rose-400 transition"
                  title="Remove from shelf"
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
