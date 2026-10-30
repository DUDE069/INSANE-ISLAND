import type { FC } from 'react';
import { AppSettings, MonitorInfo } from '../types';
import { ThemeSelector } from './ThemeSelector';
import { Monitor, Sliders, Palette, EyeOff, Keyboard, Zap } from 'lucide-react';

interface SettingsPanelProps {
  settings: AppSettings;
  monitors: MonitorInfo[];
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
}

export const SettingsPanel: FC<SettingsPanelProps> = ({
  settings,
  monitors,
  onUpdateSettings,
}) => {
  return (
    <div className="space-y-4 text-xs text-white/80 p-1">
      {/* Section: Monitor Selection */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
        <div className="flex items-center gap-2 mb-2 font-medium text-white/90">
          <Monitor className="w-4 h-4 text-sky-400" />
          <span>Active Display (Multi-Monitor)</span>
        </div>
        <select
          value={settings.monitor_index}
          onChange={(e) => onUpdateSettings({ monitor_index: Number(e.target.value) })}
          className="w-full bg-black/40 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400 transition"
        >
          {monitors.map((m) => (
            <option key={m.index} value={m.index} className="bg-zinc-900 text-white">
              {m.name} {m.is_primary ? '(Primary)' : ''} — {m.width}x{m.height}
            </option>
          ))}
        </select>
      </div>

      {/* Section: Notch Dimensions & Offset */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Sliders className="w-4 h-4 text-emerald-400" />
          <span>Shape & Dimensions</span>
        </div>

        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/60">Idle Width</span>
            <span className="font-mono text-white/90">{settings.notch_width}px</span>
          </div>
          <input
            type="range"
            min="150"
            max="300"
            step="5"
            value={settings.notch_width}
            onChange={(e) => onUpdateSettings({ notch_width: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/60">Idle Height</span>
            <span className="font-mono text-white/90">{settings.notch_height}px</span>
          </div>
          <input
            type="range"
            min="26"
            max="44"
            step="2"
            value={settings.notch_height}
            onChange={(e) => onUpdateSettings({ notch_height: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/60">Corner Radius</span>
            <span className="font-mono text-white/90">{settings.border_radius}px</span>
          </div>
          <input
            type="range"
            min="10"
            max="24"
            step="1"
            value={settings.border_radius}
            onChange={(e) => onUpdateSettings({ border_radius: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/60">Top Offset</span>
            <span className="font-mono text-white/90">{settings.offset_y}px</span>
          </div>
          <input
            type="range"
            min="0"
            max="40"
            step="2"
            value={settings.offset_y}
            onChange={(e) => onUpdateSettings({ offset_y: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>
      </div>

      {/* Section: Themes */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Palette className="w-4 h-4 text-purple-400" />
          <span>Visual Theme</span>
        </div>
        <ThemeSelector
          currentTheme={settings.theme}
          onSelectTheme={(theme) => onUpdateSettings({ theme })}
        />
      </div>

      {/* Section: Behavior & Toggles */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-2.5">
        <label className="flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-amber-400" />
            <div>
              <div className="font-medium text-white/90">Fullscreen Auto-Hide</div>
              <div className="text-[10px] text-white/50">Hide notch when running games or full-screen video</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.fullscreen_autohide}
            onChange={(e) => onUpdateSettings({ fullscreen_autohide: e.target.checked })}
            className="w-4 h-4 accent-sky-400 rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-rose-400" />
            <div>
              <div className="font-medium text-white/90">Minimal Resource Mode</div>
              <div className="text-[10px] text-white/50">Slow down background polling and lighten animations (&lt;50 MB RAM)</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.minimal_resource_mode}
            onChange={(e) => onUpdateSettings({ minimal_resource_mode: e.target.checked })}
            className="w-4 h-4 accent-sky-400 rounded cursor-pointer"
          />
        </label>
      </div>

      {/* Section: Shortcuts */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-sky-400" />
          <span>Toggle Notch Hotkey</span>
        </div>
        <span className="px-2 py-0.5 rounded-lg bg-black/50 border border-white/20 font-mono text-[11px] text-white/80">
          {settings.global_shortcut}
        </span>
      </div>
    </div>
  );
};
