import type { FC } from 'react';
import { Theme } from '../types';

interface ThemeSelectorProps {
  currentTheme: Theme;
  onSelectTheme: (theme: Theme) => void;
}

const themes: { id: Theme; name: string; desc: string; previewClass: string }[] = [
  { id: 'liquid_glass', name: 'Liquid Glass', desc: 'Live bending glass with specular reflection sheen', previewClass: 'bg-gradient-to-b from-white/35 via-white/10 to-white/5 border border-white/50 shadow-[inset_0_1px_2px_rgba(255,255,255,0.7)] backdrop-blur-xl' },
  { id: 'oled', name: 'OLED Black', desc: 'Pure pitch black with crisp contrast', previewClass: 'bg-black border border-white/20' },
  { id: 'acrylic', name: 'Acrylic Glass', desc: 'Frosted blur with subtle translucency', previewClass: 'bg-zinc-900/80 border border-white/30 backdrop-blur-md' },
  { id: 'midnight', name: 'Midnight', desc: 'Deep cosmic navy with cyan accent', previewClass: 'bg-[#0b1329] border border-cyan-500/40' },
  { id: 'light', name: 'Light Frost', desc: 'Frosted white with clean dark typography', previewClass: 'bg-slate-100 text-zinc-900 border border-slate-300' },
];

export const ThemeSelector: FC<ThemeSelectorProps> = ({ currentTheme, onSelectTheme }) => {
  return (
    <div className="grid grid-cols-2 gap-2 mt-2">
      {themes.map((t) => (
        <button
          key={t.id}
          onClick={() => onSelectTheme(t.id)}
          className={`flex items-center gap-3 p-2.5 rounded-xl text-left transition-all duration-200 border ${
            currentTheme === t.id
              ? 'border-sky-400 bg-sky-500/10 shadow-sm'
              : 'border-white/10 hover:border-white/20 bg-white/5'
          }`}
        >
          <div className={`w-6 h-6 rounded-lg ${t.previewClass} flex items-center justify-center shrink-0`}>
            {currentTheme === t.id && <div className="w-2 h-2 rounded-full bg-sky-400" />}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-white/90 truncate">{t.name}</div>
            <div className="text-[10px] text-white/50 truncate">{t.desc}</div>
          </div>
        </button>
      ))}
    </div>
  );
};
