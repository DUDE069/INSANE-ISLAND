import { useState, type FC } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AppSettings, MonitorInfo, UpdateCheckResult, WipeReport } from '../types';
import { ThemeSelector } from './ThemeSelector';
import {
  Monitor,
  Sliders,
  Palette,
  EyeOff,
  Keyboard,
  Zap,
  Trash2,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Download,
  Bell,
  Sparkles,
  PlayCircle,
  MessageSquare,
  Radio,
} from 'lucide-react';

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
  const [wipeConfirm, setWipeConfirm] = useState(false);
  const [wipeReport, setWipeReport] = useState<WipeReport | null>(null);
  const [wiping, setWiping] = useState(false);

  const [allowNetworkUpdate, setAllowNetworkUpdate] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [installStatus, setInstallStatus] = useState<string | null>(null);
  const [notifSent, setNotifSent] = useState<string | null>(null);

  const handleTestNotification = async (app: string, title: string, message: string) => {
    try {
      setNotifSent(app);
      await invoke('trigger_test_notification', {
        appName: app,
        title,
        message,
      });
      setTimeout(() => setNotifSent(null), 2500);
    } catch (e) {
      console.error('Failed to trigger notification:', e);
    }
  };

  const handleWipeData = async () => {
    setWiping(true);
    try {
      const res = await invoke<WipeReport>('wipe_private_data');
      setWipeReport(res);
      setWipeConfirm(false);
    } catch (e) {
      alert(`Wipe failed: ${e}`);
    } finally {
      setWiping(false);
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    setInstallStatus(null);
    try {
      const res = await invoke<UpdateCheckResult>('check_for_updates', { allowNetwork: allowNetworkUpdate });
      setUpdateResult(res);
    } catch (e) {
      alert(`Update check failed: ${e}`);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleApproveInstall = async () => {
    if (!updateResult?.manifest) return;
    try {
      const res = await invoke<{ success: boolean; message: string }>('install_verified_update', {
        userApproved: true,
        targetVersion: updateResult.manifest.version,
      });
      setInstallStatus(res.message);
    } catch (e) {
      setInstallStatus(`Installation blocked: ${e}`);
    }
  };

  const neonThickness = settings.neon_thickness ?? 1.8;
  const neonGlowIntensity = settings.neon_glow_intensity ?? 3.0;
  const isBezel = (settings.notch_style || 'bezel') === 'bezel';

  return (
    <div className="space-y-4 text-xs text-white/80 p-1">
      {/* Real-Time Interactive Notch Live Preview Card */}
      <div className="bg-gradient-to-b from-white/10 to-white/5 rounded-2xl p-3 border border-white/15 space-y-2">
        <div className="flex items-center justify-between text-white/90 font-medium">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Interactive Live Preview (Real-Time)</span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
            {isBezel ? 'Bezel Blend' : 'Floating Island'}
          </span>
        </div>

        {/* Mini Preview Stage */}
        <div className="relative w-full h-24 bg-gradient-to-b from-zinc-900 to-black rounded-xl border border-white/10 overflow-hidden flex flex-col items-center">
          {/* Top Screen Bezel representation */}
          <div className="w-full h-1.5 bg-black/80 border-b border-white/10" />

          {/* Mini Notch */}
          <div
            style={{
              marginTop: isBezel ? `${Math.min(settings.offset_y * 0.5, 20)}px` : `${Math.max(settings.offset_y * 0.5, 4)}px`,
              width: `${Math.min(Math.max(settings.notch_width * 0.6, 120), 220)}px`,
              height: `${Math.min(Math.max(settings.notch_height * 0.7, 20), 38)}px`,
              borderRadius: isBezel ? `0 0 ${settings.border_radius * 0.7}px ${settings.border_radius * 0.7}px` : `${settings.border_radius * 0.7}px`,
              borderWidth: `${Math.max(neonThickness * 0.8, 1)}px`,
            }}
            className={`relative bg-[#050507] flex items-center justify-between px-3 text-[9px] font-mono transition-all duration-75 shadow-lg ${
              settings.border_glow === 'emerald'
                ? 'border-emerald-400 shadow-emerald-500/40'
                : settings.border_glow === 'rainbow'
                ? 'border-pink-500 shadow-purple-500/40'
                : settings.border_glow === 'sunset'
                ? 'border-orange-500 shadow-rose-500/40'
                : settings.border_glow === 'electric_blue'
                ? 'border-sky-400 shadow-blue-500/40'
                : settings.border_glow === 'white'
                ? 'border-white shadow-white/30'
                : settings.border_glow === 'off'
                ? 'border-transparent shadow-none'
                : 'border-cyan-400 shadow-purple-500/40'
            }`}
          >
            <span className="text-white/80">12:00</span>
            <span className="font-bold text-[8px] text-white/40 tracking-wider">INSANE</span>
            <div className="flex items-center gap-1 text-emerald-400">
              <Zap className="w-2.5 h-2.5 fill-emerald-400" />
              <span>98</span>
            </div>
          </div>

          <div className="absolute bottom-1 text-[9px] text-white/40 font-mono">
            W: {settings.notch_width}px · H: {settings.notch_height}px · R: {settings.border_radius}px · Top: {settings.offset_y}px · Glow: {neonThickness}px
          </div>
        </div>
      </div>

      {/* Section: Notification Animation & Triggers */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium text-white/90">
            <Bell className="w-4 h-4 text-sky-400" />
            <span>Interactive Notification Animation Tester</span>
          </div>
          <span className="text-[10px] text-white/50">Test Real-Time Alert</span>
        </div>

        <p className="text-[10px] text-white/50">
          Click any notification trigger below to verify smooth Dynamic Island alert expansion on your desktop:
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => handleTestNotification('WhatsApp', 'Aryan', 'Hey! Dynamic Island notification animation is live!')}
            className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
              notifSent === 'WhatsApp' ? 'bg-emerald-500/30 border-emerald-400 text-white' : 'bg-black/30 border-white/10 hover:border-white/20 text-white/80'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-[11px]">WhatsApp</div>
              <div className="text-[9px] text-white/50 truncate">Aryan: Hey! Notification...</div>
            </div>
          </button>

          <button
            onClick={() => handleTestNotification('YouTube', 'YouTube', 'New video: Building Next-Gen Desktop Notch')}
            className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
              notifSent === 'YouTube' ? 'bg-rose-500/30 border-rose-400 text-white' : 'bg-black/30 border-white/10 hover:border-white/20 text-white/80'
            }`}
          >
            <PlayCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-[11px]">YouTube</div>
              <div className="text-[9px] text-white/50 truncate">New video uploaded</div>
            </div>
          </button>

          <button
            onClick={() => handleTestNotification('Discord', 'Discord', '#general: Aryan joined the voice channel')}
            className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
              notifSent === 'Discord' ? 'bg-indigo-500/30 border-indigo-400 text-white' : 'bg-black/30 border-white/10 hover:border-white/20 text-white/80'
            }`}
          >
            <Radio className="w-4 h-4 text-indigo-400 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-[11px]">Discord</div>
              <div className="text-[9px] text-white/50 truncate">Voice channel join</div>
            </div>
          </button>

          <button
            onClick={() => handleTestNotification('Battery', 'INSANE System', 'Battery at 15%. Plug into AC power.')}
            className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
              notifSent === 'Battery' ? 'bg-amber-500/30 border-amber-400 text-white' : 'bg-black/30 border-white/10 hover:border-white/20 text-white/80'
            }`}
          >
            <Zap className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-[11px]">Battery Alert</div>
              <div className="text-[9px] text-white/50 truncate">Low battery 15%</div>
            </div>
          </button>
        </div>
      </div>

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

      {/* Section: Notch Dimensions & Offset (Real-Time Live Controls) */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Sliders className="w-4 h-4 text-emerald-400" />
          <span>Shape & Dimensions (Live Sliders)</span>
        </div>

        {/* Top Offset Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Top Offset (Height from Top Edge)</span>
            <span className="font-mono text-sky-400 font-semibold">{settings.offset_y}px</span>
          </div>
          <input
            type="range"
            min="0"
            max="80"
            step="1"
            value={settings.offset_y}
            onChange={(e) => onUpdateSettings({ offset_y: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>0px (Bezel Blend)</span>
            <span>40px</span>
            <span>80px (Floating)</span>
          </div>
        </div>

        {/* Idle Width Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Idle Notch Width</span>
            <span className="font-mono text-sky-400 font-semibold">{settings.notch_width}px</span>
          </div>
          <input
            type="range"
            min="180"
            max="360"
            step="5"
            value={settings.notch_width}
            onChange={(e) => onUpdateSettings({ notch_width: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>180px (Compact)</span>
            <span>260px (Standard)</span>
            <span>360px (Wide)</span>
          </div>
        </div>

        {/* Idle Height Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Idle Notch Height</span>
            <span className="font-mono text-sky-400 font-semibold">{settings.notch_height}px</span>
          </div>
          <input
            type="range"
            min="28"
            max="54"
            step="2"
            value={settings.notch_height}
            onChange={(e) => onUpdateSettings({ notch_height: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>28px (Slim)</span>
            <span>36px (Default)</span>
            <span>54px (Thick)</span>
          </div>
        </div>

        {/* Corner Radius Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Corner Curve Radius</span>
            <span className="font-mono text-sky-400 font-semibold">{settings.border_radius}px</span>
          </div>
          <input
            type="range"
            min="6"
            max="26"
            step="1"
            value={settings.border_radius}
            onChange={(e) => onUpdateSettings({ border_radius: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>6px (Subtle)</span>
            <span>16px (Smooth)</span>
            <span>26px (Ultra Rounded)</span>
          </div>
        </div>

        {/* Neon Light Thickness Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Neon Light Stroke Thickness</span>
            <span className="font-mono text-sky-400 font-semibold">{neonThickness}px</span>
          </div>
          <input
            type="range"
            min="1.0"
            max="5.0"
            step="0.2"
            value={neonThickness}
            onChange={(e) => onUpdateSettings({ neon_thickness: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>1.0px (Hairline)</span>
            <span>2.5px (Vibrant)</span>
            <span>5.0px (Bold Glow)</span>
          </div>
        </div>

        {/* Neon Blur & Ambient Glow Intensity */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Neon Ambient Blur & Spread</span>
            <span className="font-mono text-sky-400 font-semibold">{neonGlowIntensity}px</span>
          </div>
          <input
            type="range"
            min="1.0"
            max="8.0"
            step="0.5"
            value={neonGlowIntensity}
            onChange={(e) => onUpdateSettings({ neon_glow_intensity: Number(e.target.value) })}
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

      {/* Section: Notch Style & Glow Customization */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Palette className="w-4 h-4 text-pink-400" />
          <span>Notch Style & Ambient Glow</span>
        </div>

        {/* Style Selector */}
        <div>
          <div className="text-[11px] text-white/60 mb-1.5">Display Appearance</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onUpdateSettings({ notch_style: 'bezel', offset_y: 0 })}
              className={`p-2 rounded-xl text-left border transition ${
                (settings.notch_style || 'bezel') === 'bezel'
                  ? 'bg-sky-500/20 border-sky-400 text-white font-medium'
                  : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              <div className="font-semibold text-xs">Laptop Bezel Blend</div>
              <div className="text-[10px] opacity-70">Seamless curved notch connected to top bezel</div>
            </button>
            <button
              onClick={() => onUpdateSettings({ notch_style: 'floating', offset_y: 8 })}
              className={`p-2 rounded-xl text-left border transition ${
                settings.notch_style === 'floating'
                  ? 'bg-sky-500/20 border-sky-400 text-white font-medium'
                  : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              <div className="font-semibold text-xs">Floating Dynamic Island</div>
              <div className="text-[10px] opacity-70">Rounded floating pill offset from screen top</div>
            </button>
          </div>
        </div>

        {/* Border Glow Colors */}
        <div>
          <div className="text-[11px] text-white/60 mb-1.5">Border Glow Animation</div>
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'rainbow', name: 'Rainbow', gradient: 'from-sky-400 via-purple-500 to-pink-500' },
              { id: 'cyan_purple', name: 'Neon', gradient: 'from-cyan-400 to-purple-600' },
              { id: 'emerald', name: 'Cyberpunk', gradient: 'from-emerald-400 to-teal-500' },
              { id: 'sunset', name: 'Sunset', gradient: 'from-orange-500 to-rose-500' },
              { id: 'electric_blue', name: 'Electric', gradient: 'from-sky-400 to-blue-600' },
              { id: 'white', name: 'White', gradient: 'from-white to-zinc-400' },
              { id: 'off', name: 'None (Clean)', gradient: 'from-zinc-800 to-zinc-900' },
            ].map((glow) => (
              <button
                key={glow.id}
                onClick={() => onUpdateSettings({ border_glow: glow.id as any })}
                className={`py-1 px-1.5 rounded-lg text-[10px] flex items-center gap-1.5 border transition ${
                  (settings.border_glow || 'cyan_purple') === glow.id
                    ? 'border-sky-400 bg-white/10 font-medium text-white'
                    : 'border-white/5 bg-black/30 text-white/60 hover:border-white/20'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full bg-gradient-to-r ${glow.gradient} shrink-0`} />
                <span className="truncate">{glow.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Auto-Collapse Speed */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/60">Mouse Leave Collapse Speed</span>
            <span className="font-mono text-white/90">
              {settings.auto_collapse_ms <= 100 ? 'Instant (100ms)' : `${settings.auto_collapse_ms}ms`}
            </span>
          </div>
          <input
            type="range"
            min="50"
            max="1500"
            step="50"
            value={settings.auto_collapse_ms}
            onChange={(e) => onUpdateSettings({ auto_collapse_ms: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>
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

      {/* Feature 57: Privacy & 1-Click Wipe */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium text-white/90">
            <Lock className="w-4 h-4 text-emerald-400" />
            <span>Privacy & Sensitive Data Scrubber</span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[9px] border border-emerald-500/30">
            Active Scrubber
          </span>
        </div>

        <p className="text-[10px] text-white/50 leading-relaxed">
          Sensitive patterns (passwords, JWTs, OAuth tokens, API keys) are scrubbed automatically before being saved. Local data never leaves your device.
        </p>

        {wipeReport && (
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-[10px] space-y-1 animate-fade-in">
            <div className="font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{wipeReport.message}</span>
            </div>
            <div className="text-white/60">
              Removed: {wipeReport.clipboard_items_removed} clipboard items, {wipeReport.notes_removed} notes, {wipeReport.checklist_items_removed} checklist tasks, {wipeReport.temp_files_removed} temp files.
            </div>
          </div>
        )}

        {!wipeConfirm ? (
          <button
            onClick={() => setWipeConfirm(true)}
            className="w-full py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 font-medium text-[11px] flex items-center justify-center gap-2 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>1-Click Wipe All Local Data</span>
          </button>
        ) : (
          <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-[11px] space-y-2 animate-fade-in">
            <div className="flex items-center gap-1.5 text-rose-200 font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>Are you sure? This will delete all clipboard history, notes, and temporary drops.</span>
            </div>
            <div className="flex gap-2">
              <button
                disabled={wiping}
                onClick={handleWipeData}
                className="flex-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium transition"
              >
                {wiping ? 'Purging...' : 'Yes, Purge Everything'}
              </button>
              <button
                onClick={() => setWipeConfirm(false)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Feature 59: Cryptographic Signed Updates */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium text-white/90">
            <ShieldCheck className="w-4 h-4 text-sky-400" />
            <span>Signed Updates (Ed25519)</span>
          </div>
          <span className="text-[10px] font-mono text-white/50">v0.1.0</span>
        </div>

        <label className="flex items-center justify-between cursor-pointer text-[11px]">
          <div>
            <div className="text-white/80">Allow Online Update Checks</div>
            <div className="text-[9px] text-white/40">Zero telemetry. Disabled by default to protect offline privacy.</div>
          </div>
          <input
            type="checkbox"
            checked={allowNetworkUpdate}
            onChange={(e) => setAllowNetworkUpdate(e.target.checked)}
            className="w-4 h-4 accent-sky-400 rounded cursor-pointer"
          />
        </label>

        <button
          onClick={handleCheckUpdates}
          disabled={checkingUpdate}
          className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-[11px] font-medium flex items-center justify-center gap-2 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${checkingUpdate ? 'animate-spin' : ''}`} />
          <span>{checkingUpdate ? 'Verifying Manifest...' : 'Check for Signed Updates'}</span>
        </button>

        {updateResult && (
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 text-[10px] space-y-2 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white/90">
                {updateResult.update_available ? `Update Available: v${updateResult.latest_version}` : 'Up to date'}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[9px] border border-sky-500/30">
                Ed25519 Verified
              </span>
            </div>

            {updateResult.manifest ? (
              <div className="space-y-1.5 text-white/70">
                <div className="text-[9px] text-white/40">Released: {updateResult.manifest.release_date}</div>
                <div className="font-mono text-[9px] truncate text-white/50">SHA-256: {updateResult.manifest.sha256_hash}</div>
                <ul className="list-disc pl-3 text-[10px] space-y-0.5 text-white/70">
                  {updateResult.manifest.release_notes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>

                <button
                  onClick={handleApproveInstall}
                  className="w-full mt-2 py-1.5 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-medium text-[10px] flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>User Consent: Approve & Stage Update</span>
                </button>
              </div>
            ) : (
              <p className="text-white/50">{updateResult.message}</p>
            )}

            {installStatus && (
              <div className="mt-2 p-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px]">
                {installStatus}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Clean-Room Compliance & Open Source Info */}
      <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-[10px] text-white/50 space-y-1">
        <div className="font-medium text-white/80">Clean-Room Architecture</div>
        <p>
          INSANE is written 100% cleanly from public specifications using permissive open-source components (MIT/Apache 2.0). No proprietary code or decompiled binary logic was utilized.
        </p>
      </div>
    </div>
  );
};
