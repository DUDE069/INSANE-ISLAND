import { type FC } from 'react';
import { 
  Globe, 
  Code, 
  Music, 
  Terminal, 
  Folder, 
  FileText, 
  Calculator, 
  Activity, 
  Settings, 
  Scissors
} from 'lucide-react';

interface AppItem {
  id: string;
  name: string;
  icon: any;
  color: string;
}

const apps: AppItem[] = [
  { id: 'chrome', name: 'Chrome', icon: Globe, color: 'text-amber-400 bg-amber-400/10 border-amber-400/30' },
  { id: 'code', name: 'VS Code', icon: Code, color: 'text-sky-400 bg-sky-400/10 border-sky-400/30' },
  { id: 'spotify', name: 'Spotify', icon: Music, color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' },
  { id: 'explorer', name: 'Explorer', icon: Folder, color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30' },
  { id: 'terminal', name: 'Terminal', icon: Terminal, color: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30' },
  { id: 'notepad', name: 'Notepad', icon: FileText, color: 'text-blue-400 bg-blue-400/10 border-blue-400/30' },
  { id: 'calculator', name: 'Calculator', icon: Calculator, color: 'text-purple-400 bg-purple-400/10 border-purple-400/30' },
  { id: 'taskmgr', name: 'Task Manager', icon: Activity, color: 'text-rose-400 bg-rose-400/10 border-rose-400/30' },
  { id: 'snipping', name: 'Snipping Tool', icon: Scissors, color: 'text-orange-400 bg-orange-400/10 border-orange-400/30' },
  { id: 'settings', name: 'Settings', icon: Settings, color: 'text-zinc-300 bg-zinc-400/10 border-zinc-400/30' },
];

export const AppsWidget: FC<{ onClose?: () => void }> = ({ onClose }) => {
  const handleLaunch = async (target: string) => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('launch_system_target', { target });
      } catch (e) {
        console.warn('Launch target failed:', e);
      }
    }
    if (onClose) onClose();
  };

  return (
    <div className="space-y-2 p-1">
      <div className="text-[10px] font-semibold text-white/50 uppercase tracking-wider mb-2">
        Frequently Used Applications
      </div>
      <div className="grid grid-cols-5 gap-2">
        {apps.map((app) => {
          const Icon = app.icon;
          return (
            <button
              key={app.id}
              onClick={() => handleLaunch(app.id)}
              className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/5 hover:border-white/20 transition-all hover:scale-105 group"
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${app.color} transition-transform group-hover:scale-110`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] text-white/80 group-hover:text-white font-medium truncate w-full text-center">
                {app.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
