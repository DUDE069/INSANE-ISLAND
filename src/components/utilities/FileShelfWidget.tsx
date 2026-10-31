import { useState, type FC, type DragEvent } from 'react';
import { FolderDown, File, Trash2 } from 'lucide-react';

interface ParkedFile {
  id: string;
  name: string;
  size: string;
  type: string;
}

export const FileShelfWidget: FC = () => {
  const [files, setFiles] = useState<ParkedFile[]>([
    { id: '1', name: 'quarterly_report.pdf', size: '1.4 MB', type: 'application/pdf' },
    { id: '2', name: 'app_icon_512.png', size: '240 KB', type: 'image/png' },
  ]);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const newFiles: ParkedFile[] = Array.from(e.dataTransfer.files).map((f) => ({
        id: Math.random().toString(36).substring(2, 9),
        name: f.name,
        size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
        type: f.type || 'file',
      }));
      setFiles([...newFiles, ...files]);
    }
  };

  const handleRemove = (id: string) => {
    setFiles(files.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-2xl p-4 text-center transition-all ${
          isDragging
            ? 'border-sky-400 bg-sky-500/10 scale-[1.01]'
            : 'border-white/15 bg-white/5 hover:border-white/25'
        }`}
      >
        <FolderDown className="w-6 h-6 text-sky-400 mx-auto mb-1.5" />
        <div className="font-medium text-white/90 text-xs">Drop files here to park them</div>
        <div className="text-[10px] text-white/40 mt-0.5">
          Temporary shelf for dragging files between apps and monitors
        </div>
      </div>

      {/* Parked Files List */}
      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {files.length === 0 ? (
          <div className="text-center py-4 text-white/30 text-xs">Shelf is currently empty</div>
        ) : (
          files.map((file) => (
            <div
              key={file.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', file.name);
              }}
              className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5 hover:border-sky-400/40 hover:bg-sky-500/10 cursor-grab active:cursor-grabbing transition group"
              title="Drag this file to any open window or application"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <File className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="font-medium text-white/90 truncate">{file.name}</div>
                  <div className="text-[10px] text-white/40">{file.size}</div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleRemove(file.id)}
                  className="p-1 rounded-lg hover:bg-white/10 text-white/40 hover:text-rose-400 transition"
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
