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
