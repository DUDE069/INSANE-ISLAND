import { useState, useEffect, type FC } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AppSettings, MonitorInfo, UpdateCheckResult, WipeReport, NeonAnimation, NotchFontFamily } from '../types';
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
  Type,
  Activity,
  Layers,
  Wand2,
  Power,
  Timer,
  ChevronUp,
  ChevronDown,
  Mic,
  Camera,
  MapPin,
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

  // Live Interactive Preview Simulator states
  const [previewHover, setPreviewHover] = useState(false);
  const [previewAlert, setPreviewAlert] = useState<{ title: string; subtitle: string; icon: string } | null>(null);
  const [previewFocus, setPreviewFocus] = useState(false);
  const [isPreviewCollapsed, setIsPreviewCollapsed] = useState(false);

  // Startup with Windows state
  const [startupEnabled, setStartupEnabled] = useState(false);
  const [startupLoading, setStartupLoading] = useState(false);

  // Load startup state on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      invoke<boolean>('get_startup_enabled')
        .then(setStartupEnabled)
        .catch(() => setStartupEnabled(false));
    }
  }, []);

  const handleToggleStartup = async (enabled: boolean) => {
    setStartupLoading(true);
    try {
      const result = await invoke<boolean>('set_startup_enabled', { enabled });
      setStartupEnabled(result);
    } catch (e) {
      alert(`Startup registration failed: ${e}`);
    } finally {
      setStartupLoading(false);
    }
  };

  const handleTestNotification = async (app: string, title: string, message: string) => {
    try {
      setNotifSent(app);
      const alertPayload = {
        id: `notif-${Date.now()}`,
        type: 'notification',
        title,
        subtitle: message,
        icon: app,
        durationMs: 4500,
      };

      // 1. Immediately trigger the interactive sticky preview in Settings
      setPreviewAlert({ title, subtitle: message, icon: app });
      setTimeout(() => setPreviewAlert(null), 4500);

      // 2. Dispatch locally via DOM event so real notch updates with dynamic expansion instantly
      window.dispatchEvent(new CustomEvent('island-alert-local', { detail: alertPayload }));

      // If privacy indicator test, also trigger privacy aura & right-side glowing badge
      if (app === 'microphone' || app === 'camera' || app === 'location') {
        window.dispatchEvent(
          new CustomEvent('privacy-activity-local', {
            detail: {
              capability: app,
              status: 'active',
              app_name: 'Chrome',
              title,
              subtitle: message,
              timestamp_ms: Date.now(),
            },
          })
        );
      }

      // 3. Trigger via Tauri backend (emits island-alert globally and to window)
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        await invoke('trigger_test_notification', {
          appName: app,
          title,
          message,
        });
      }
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
  const neonAnim = settings.neon_animation || 'orbit';
  const earSize = settings.ear_size ?? 12;

  const getFontFamilyStyle = () => {
    switch (settings.font_family) {
      case 'system':
        return '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      case 'orbitron':
        return '"Orbitron", "Copperplate", "Arial Black", sans-serif';
      case 'inter':
        return '"Inter", -apple-system, sans-serif';
      case 'serif':
        return 'Georgia, Cambria, "Times New Roman", serif';
      case 'mono':
      default:
        return '"SF Mono", "JetBrains Mono", Consolas, "Fira Code", monospace';
    }
  };

  return (
    <div className="space-y-4 text-xs text-white/80 p-1">
      {/* Sticky Real-Time Interactive Notch Live Preview Card (Ultra-Compact & Collapsible) */}
      <div className="sticky top-0 z-30 bg-zinc-950/95 backdrop-blur-md rounded-2xl p-2.5 border border-white/20 shadow-2xl space-y-1.5">
        <div className="flex items-center justify-between text-white/90 font-medium">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[11px] font-semibold">Live Notch Preview</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase">
              {neonAnim}
            </span>
            <button
              onClick={() => setIsPreviewCollapsed((prev) => !prev)}
              className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition"
              title={isPreviewCollapsed ? 'Expand live preview' : 'Collapse live preview to free up screen space'}
            >
              <span>{isPreviewCollapsed ? 'Expand Preview' : 'Collapse'}</span>
              {isPreviewCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            </button>
          </div>
        </div>

        {/* Mini Preview Stage — Compact height (h-16 / 64px) so 75%+ of screen is reserved for settings */}
        {!isPreviewCollapsed && (
          <div
            onMouseEnter={() => setPreviewHover(true)}
            onMouseLeave={() => setPreviewHover(false)}
            className="relative w-full h-16 bg-gradient-to-b from-zinc-900 to-black rounded-xl border border-white/10 overflow-hidden flex flex-col items-center justify-center cursor-pointer group"
            title="Hover to preview dock, or click buttons below to test alerts"
          >
            {/* Top Screen Bezel representation */}
            <div className="absolute top-0 w-full h-1 bg-black/80 border-b border-white/10" />

            {/* Animated SVG Notch — mirrors real DynamicIsland bezel mode exactly */}
            {(() => {
              const isAlerting = Boolean(previewAlert);
              const isDocking = previewHover && !isAlerting;
              const previewEar = Math.round(earSize * 0.55);
              const previewW = isAlerting 
                ? 260 
                : isDocking 
                ? 230 
                : Math.min(Math.max(Math.round(settings.notch_width * 0.52), 110), 180);
              const previewH = isAlerting ? 26 : isDocking ? 24 : Math.min(Math.max(Math.round(settings.notch_height * 0.62), 16), 26);
              const previewR = Math.round(settings.border_radius * 0.6);
              const previewTotal = previewW + 2 * previewEar;
              const pE = previewEar;
              const pW = previewW;
              const pH = previewH;
              const pR = Math.min(previewR, pH * 0.62, pW * 0.38);
              const pMidY = pH * 0.48;

              // Smooth continuous S-curve (zero rectangular notches or sharp steps)
              const borderPath = `M 0,0 C ${(pE * 0.45).toFixed(1)},0 ${(pE * 0.85).toFixed(1)},${(pMidY * 0.4).toFixed(1)} ${pE.toFixed(1)},${pMidY.toFixed(1)} C ${pE.toFixed(1)},${(pH - pR * 0.4).toFixed(1)} ${(pE + pR * 0.35).toFixed(1)},${pH.toFixed(1)} ${(pE + pR).toFixed(1)},${pH.toFixed(1)} L ${(pE + pW - pR).toFixed(1)},${pH.toFixed(1)} C ${(pE + pW - pR * 0.35).toFixed(1)},${pH.toFixed(1)} ${(pE + pW).toFixed(1)},${(pH - pR * 0.4).toFixed(1)} ${(pE + pW).toFixed(1)},${pMidY.toFixed(1)} C ${(pE + pW + pE * 0.15).toFixed(1)},${(pMidY * 0.4).toFixed(1)} ${(previewTotal - pE * 0.45).toFixed(1)},0 ${previewTotal.toFixed(1)},0`;
              const bodyPath = `${borderPath} L 0,0 Z`;
              const glowId = 'preview-neon-glow';
              const spd = settings.neon_speed ?? 3.5;
              const anim = settings.neon_animation || 'orbit';
              const thick = (settings.neon_thickness ?? 1.8) * 0.55;
              const blur = (settings.neon_glow_intensity ?? 3.0) * 0.5;
              const glow = settings.border_glow;
              const marginTop = isBezel ? Math.min(settings.offset_y * 0.25, 8) : Math.max(settings.offset_y * 0.25, 2);

              const getGlowStops = () => {
                if (glow === 'custom') return (
                  <>
                    <stop offset="0%" stopColor={settings.neon_primary_color || '#00f0ff'} />
                    <stop offset="50%" stopColor={settings.neon_secondary_color || '#ff007f'} />
                    <stop offset="100%" stopColor={settings.neon_primary_color || '#00f0ff'} />
                  </>
                );
                if (glow === 'emerald') return (<><stop offset="0%" stopColor="#10b981" /><stop offset="50%" stopColor="#22c55e" /><stop offset="100%" stopColor="#10b981" /></>);
                if (glow === 'rainbow') return (<><stop offset="0%" stopColor="#ec4899" /><stop offset="35%" stopColor="#a855f7" /><stop offset="70%" stopColor="#3b82f6" /><stop offset="100%" stopColor="#10b981" /></>);
                if (glow === 'sunset') return (<><stop offset="0%" stopColor="#f97316" /><stop offset="50%" stopColor="#ef4444" /><stop offset="100%" stopColor="#ec4899" /></>);
                if (glow === 'electric_blue') return (<><stop offset="0%" stopColor="#38bdf8" /><stop offset="50%" stopColor="#2563eb" /><stop offset="100%" stopColor="#38bdf8" /></>);
                if (glow === 'aurora') return (<><stop offset="0%" stopColor="#10b981" /><stop offset="50%" stopColor="#06b6d4" /><stop offset="100%" stopColor="#6366f1" /></>);
                if (glow === 'cyberpunk') return (<><stop offset="0%" stopColor="#ff007f" /><stop offset="50%" stopColor="#00f0ff" /><stop offset="100%" stopColor="#ffe600" /></>);
                if (glow === 'cosmic_violet') return (<><stop offset="0%" stopColor="#7c3aed" /><stop offset="50%" stopColor="#c084fc" /><stop offset="100%" stopColor="#38bdf8" /></>);
                if (glow === 'solar_fire') return (<><stop offset="0%" stopColor="#f59e0b" /><stop offset="50%" stopColor="#ef4444" /><stop offset="100%" stopColor="#f97316" /></>);
                if (glow === 'white') return (<><stop offset="0%" stopColor="#ffffff" /><stop offset="50%" stopColor="#94a3b8" /><stop offset="100%" stopColor="#ffffff" /></>);
                if (glow === 'off') return null;
                return (<><stop offset="0%" stopColor="#06b6d4" /><stop offset="50%" stopColor="#a855f7" /><stop offset="100%" stopColor="#06b6d4" /></>);
              };

              return (
                <svg
                  style={{ marginTop, flexShrink: 0, transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
                  width={previewTotal}
                  height={previewH + 2}
                  viewBox={`0 0 ${previewTotal} ${previewH + 2}`}
                  overflow="visible"
                >
                  <defs>
                    <linearGradient id="preview-liquid-glass" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="rgba(255, 255, 255, 0.45)" />
                      <stop offset="15%" stopColor="rgba(200, 220, 255, 0.22)" />
                      <stop offset="50%" stopColor="rgba(35, 48, 72, 0.35)" />
                      <stop offset="85%" stopColor="rgba(20, 28, 48, 0.50)" />
                      <stop offset="100%" stopColor="rgba(255, 255, 255, 0.35)" />
                    </linearGradient>

                    <linearGradient id={glowId} x1="0%" y1="0%" x2="100%" y2="0%">
                      {anim === 'orbit' && (
                        <>
                          <animate attributeName="x1" values="0%;100%;0%" dur={`${spd}s`} repeatCount="indefinite" />
                          <animate attributeName="x2" values="100%;0%;100%" dur={`${spd}s`} repeatCount="indefinite" />
                        </>
                      )}
                      {anim === 'pulse' && (
                        <>
                          <animate attributeName="x1" values="0%;35%;0%" dur={`${spd}s`} repeatCount="indefinite" />
                          <animate attributeName="x2" values="100%;65%;100%" dur={`${spd}s`} repeatCount="indefinite" />
                        </>
                      )}
                      {anim === 'wave' && (
                        <>
                          <animate attributeName="x1" values="0%;80%;20%;100%;0%" dur={`${spd}s`} repeatCount="indefinite" />
                          <animate attributeName="x2" values="100%;20%;80%;0%;100%" dur={`${spd}s`} repeatCount="indefinite" />
                        </>
                      )}
                      {anim === 'chroma' && (
                        <>
                          <animate attributeName="x1" values="0%;100%;0%" dur={`${spd * 0.8}s`} repeatCount="indefinite" />
                          <animate attributeName="x2" values="100%;0%;100%" dur={`${spd * 0.8}s`} repeatCount="indefinite" />
                        </>
                      )}
                      {anim === 'strobe' && (
                        <>
                          <animate attributeName="x1" values="0%;100%;50%;0%" dur={`${spd * 0.4}s`} repeatCount="indefinite" />
                          <animate attributeName="x2" values="100%;0%;50%;100%" dur={`${spd * 0.4}s`} repeatCount="indefinite" />
                        </>
                      )}
                      {getGlowStops()}
                    </linearGradient>
                  </defs>
                  {/* Body fill (Dynamic theme awareness) */}
                  <path
                    d={bodyPath}
                    fill={
                      settings.theme === 'liquid_glass'
                        ? 'url(#preview-liquid-glass)'
                        : settings.theme === 'light'
                        ? '#f8fafc'
                        : settings.theme === 'midnight'
                        ? '#080d1a'
                        : '#050507'
                    }
                  />
                  {/* Glow blur outer */}
                  {glow !== 'off' && (
                    <path
                      d={borderPath}
                      fill="none"
                      stroke={`url(#${glowId})`}
                      strokeWidth={thick * 2.2}
                      strokeLinecap="round"
                      strokeDasharray={anim === 'beam' ? '45 180' : anim === 'bubble' ? '10 24 6 26 14 30' : undefined}
                      opacity="0.75"
                      style={{ filter: `blur(${blur}px)` }}
                    >
                      {anim === 'beam' && <animate attributeName="stroke-dashoffset" from="225" to="0" dur={`${spd}s`} repeatCount="indefinite" />}
                      {anim === 'bubble' && <animate attributeName="stroke-dashoffset" from="225" to="0" dur={`${spd * 1.25}s`} repeatCount="indefinite" />}
                      {anim === 'blink' && <animate attributeName="opacity" values="0.15;0.98;0.15" dur={`${spd * 0.75}s`} repeatCount="indefinite" />}
                      {anim === 'pulse' && <animate attributeName="opacity" values="0.35;0.95;0.35" dur={`${spd}s`} repeatCount="indefinite" />}
                      {anim === 'strobe' && <animate attributeName="opacity" values="0.95;0.1;0.95;0.15;0.95" dur={`${spd * 0.4}s`} repeatCount="indefinite" />}
                    </path>
                  )}
                  {/* Crisp hairline stroke */}
                  {glow !== 'off' && (
                    <path
                      d={borderPath}
                      fill="none"
                      stroke={`url(#${glowId})`}
                      strokeWidth={thick}
                      strokeLinecap="round"
                      strokeDasharray={anim === 'beam' ? '45 180' : anim === 'bubble' ? '10 24 6 26 14 30' : undefined}
                      opacity="0.95"
                    >
                      {anim === 'beam' && <animate attributeName="stroke-dashoffset" from="225" to="0" dur={`${spd}s`} repeatCount="indefinite" />}
                      {anim === 'bubble' && <animate attributeName="stroke-dashoffset" from="225" to="0" dur={`${spd * 1.25}s`} repeatCount="indefinite" />}
                      {anim === 'blink' && <animate attributeName="opacity" values="0.25;1.0;0.25" dur={`${spd * 0.75}s`} repeatCount="indefinite" />}
                    </path>
                  )}

                  {/* State 1: Active Alert Notification Simulation */}
                  {isAlerting && previewAlert && (
                    <>
                      <text
                        x={previewEar + 6}
                        y={previewH / 2 + 1}
                        fill="#38bdf8"
                        fontSize="7.5"
                        fontWeight="700"
                        fontFamily={getFontFamilyStyle()}
                      >
                        🔔 {previewAlert.title}
                      </text>
                      <text
                        x={previewEar + 6}
                        y={previewH / 2 + 8}
                        fill="rgba(255,255,255,0.7)"
                        fontSize="6"
                        fontFamily={getFontFamilyStyle()}
                      >
                        {previewAlert.subtitle.length > 32 ? previewAlert.subtitle.slice(0, 30) + '...' : previewAlert.subtitle}
                      </text>
                      <text
                        x={previewEar + previewW - 6}
                        y={previewH / 2 + 3}
                        fill="#34d399"
                        fontSize="6"
                        fontWeight="700"
                        fontFamily="monospace"
                        textAnchor="end"
                      >
                        INSANE
                      </text>
                    </>
                  )}

                  {/* State 2: Hover Quick Dock Simulation */}
                  {isDocking && (
                    <>
                      <text
                        x={previewEar + 6}
                        y={previewH / 2 + 3}
                        fill="rgba(255,255,255,0.9)"
                        fontSize="7"
                        fontWeight="600"
                        fontFamily={getFontFamilyStyle()}
                      >
                        12:00
                      </text>
                      <text
                        x={previewEar + previewW / 2}
                        y={previewH / 2 + 3}
                        fill="rgba(255,255,255,0.75)"
                        fontSize="6.5"
                        textAnchor="middle"
                      >
                        🏠  ⚡  🎵  ⚙️
                      </text>
                      <text
                        x={previewEar + previewW - 6}
                        y={previewH / 2 + 3}
                        fill="#34d399"
                        fontSize="6.5"
                        fontWeight="600"
                        fontFamily="monospace"
                        textAnchor="end"
                      >
                        98%
                      </text>
                    </>
                  )}

                  {/* State 3: Resting Idle Notch Simulation */}
                  {!isAlerting && !isDocking && (
                    <>
                      <text
                        x={previewEar + 6}
                        y={previewH / 2 + 3}
                        fill="rgba(255,255,255,0.85)"
                        fontSize={Math.max((settings.font_size || 11) - 3, 7)}
                        fontWeight={settings.font_weight || '600'}
                        fontFamily={getFontFamilyStyle()}
                      >
                        {settings.show_seconds ? '12:00:45' : '12:00'}
                      </text>

                      {previewFocus ? (
                        <text
                          x={previewEar + previewW / 2}
                          y={previewH / 2 + 3}
                          fill="#fbbf24"
                          fontSize="6"
                          fontWeight="700"
                          textAnchor="middle"
                          fontFamily="monospace"
                        >
                          ⏳ 25:00 Focus
                        </text>
                      ) : settings.show_brand_badge !== false ? (
                        <text
                          x={previewEar + previewW / 2}
                          y={previewH / 2 + 3}
                          fill="rgba(255,255,255,0.35)"
                          fontSize="5.5"
                          fontWeight="700"
                          textAnchor="middle"
                          letterSpacing="1"
                        >
                          INSANE
                        </text>
                      ) : null}

                      {settings.show_battery_pct !== false && (
                        <text
                          x={previewEar + previewW - 12}
                          y={previewH / 2 + 3}
                          fill="#34d399"
                          fontSize="6.5"
                          fontWeight="600"
                          fontFamily="monospace"
                        >
                          98
                        </text>
                      )}
                    </>
                  )}
                </svg>
              );
            })()}

            <div className="absolute bottom-0.5 flex items-center justify-between w-full px-2.5 text-[7.5px] text-white/40 font-mono">
              <span>
                {Boolean(previewAlert)
                  ? '🟢 Active Alert'
                  : previewHover
                  ? '⚡ Hover Quick Dock'
                  : previewFocus
                  ? '⏳ Focus Mode'
                  : '✨ Resting Bezel'}
              </span>
              <span>W:{settings.notch_width}px · H:{settings.notch_height}px</span>
            </div>
          </div>
        )}

        {/* Live Interactive Simulator Actions (Sleek Inline Scrollable Row) */}
        {!isPreviewCollapsed && (
          <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto text-[10px]">
            <button
              onClick={() => handleTestNotification('Spotify', 'Now Playing', 'Pink Floyd - Time (Dynamic Island Expansion)')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/30 hover:bg-sky-500/30 transition shrink-0"
              title="Trigger notification expansion on real notch"
            >
              <Bell className="w-3 h-3 text-sky-400" />
              <span>Notification</span>
            </button>
            <button
              onClick={() => handleTestNotification('microphone', 'Microphone Active', 'Google Chrome is actively using your microphone.')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-400/30 hover:bg-amber-500/30 transition shrink-0"
              title="Test microphone privacy alert and glowing indicator"
            >
              <Mic className="w-3 h-3 text-amber-400" />
              <span>Mic Active</span>
            </button>
            <button
              onClick={() => handleTestNotification('camera', 'Webcam Active', 'Windows Camera is currently accessing video stream.')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/30 transition shrink-0"
              title="Test webcam privacy alert and glowing indicator"
            >
              <Camera className="w-3 h-3 text-emerald-400" />
              <span>Webcam Active</span>
            </button>
            <button
              onClick={() => {
                setPreviewFocus((prev) => {
                  const next = !prev;
                  window.dispatchEvent(new CustomEvent('focus-timer-sync', { detail: { isRunning: next, seconds: 1500 } }));
                  return next;
                });
              }}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border transition shrink-0 ${
                previewFocus
                  ? 'bg-amber-500/30 text-amber-200 border-amber-400 font-semibold'
                  : 'bg-amber-500/20 text-amber-300 border-amber-400/30 hover:bg-amber-500/30'
              }`}
              title="Start focus mode countdown cycle on real notch"
            >
              <Timer className="w-3 h-3 text-amber-400" />
              <span>{previewFocus ? 'Stop Focus' : 'Focus'}</span>
            </button>
            <button
              onClick={() => {
                const anims: NeonAnimation[] = ['beam', 'bubble', 'blink', 'orbit', 'pulse', 'wave', 'chroma', 'strobe', 'static'];
                const next = anims[(anims.indexOf(neonAnim) + 1) % anims.length];
                onUpdateSettings({ neon_animation: next });
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-400/30 hover:bg-purple-500/30 transition shrink-0"
              title="Cycle next neon light animation mode"
            >
              <Sparkles className="w-3 h-3 text-purple-400" />
              <span>Cycle Neon</span>
            </button>
          </div>
        )}

        {/* Quick Disappear Shortcut Banner */}
        <div className="flex items-center justify-between px-2 py-1 rounded-xl bg-purple-500/10 border border-purple-500/20 text-[9.5px] text-purple-200">
          <div className="flex items-center gap-1.5">
            <EyeOff className="w-3 h-3 text-purple-400 shrink-0" />
            <span><strong>Disappear:</strong> Press <kbd className="px-1 py-0.2 rounded bg-black/40 border border-white/20 font-mono text-white">F8</kbd> or <kbd className="px-1 py-0.2 rounded bg-black/40 border border-white/20 font-mono text-white">Fn</kbd> to hide & pass clicks</span>
          </div>
          <span className="text-[8.5px] text-purple-300/60 font-mono shrink-0">Click-Through</span>
        </div>
      </div>

      {/* Extreme Personalization Section 1: Neon Glowing Animation Modes */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium text-white/90">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Neon Light Animation Mode</span>
          </div>
          <span className="text-[10px] text-white/50">Fluid Visual FX</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'beam', name: 'Laser Beam', desc: 'Continuous traveling beam running left to right' },
            { id: 'bubble', name: 'Floating Bubbles', desc: 'Multiple glowing beads drifting along border' },
            { id: 'blink', name: 'Blink / Breathe', desc: 'Silky smooth breathing radiant pulse' },
            { id: 'orbit', name: 'Orbit Laser', desc: 'Perimeter circular laser travel' },
            { id: 'pulse', name: 'Breathing Pulse', desc: 'Rhythmic radiant swell & fade' },
            { id: 'wave', name: 'Audio Wave', desc: 'Dual-speed harmonic motion' },
            { id: 'chroma', name: 'Chroma Cycle', desc: '360° rainbow hue rotation' },
            { id: 'strobe', name: 'Cyber Strobe', desc: 'Futuristic digital micro-pulses' },
            { id: 'supernova', name: 'Supernova', desc: 'Blazing dynamic radiant explosion pulse' },
            { id: 'twilight_flow', name: 'Twilight Flow', desc: 'Cascading ambient river wave' },
            { id: 'static', name: 'Solid Beam', desc: 'Clean razor-sharp static glow' },
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => onUpdateSettings({ neon_animation: mode.id as NeonAnimation })}
              className={`p-2 rounded-xl text-left border transition ${
                neonAnim === mode.id
                  ? 'border-cyan-400 bg-cyan-500/20 text-white font-medium'
                  : 'border-white/5 bg-black/30 text-white/60 hover:border-white/20'
              }`}
            >
              <div className="font-semibold text-[11px] truncate">{mode.name}</div>
              <div className="text-[9px] opacity-60 leading-tight truncate">{mode.desc}</div>
            </button>
          ))}
        </div>

        {/* Animation Speed Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70">Animation Cycle Speed</span>
            <span className="font-mono text-cyan-400 font-semibold">{settings.neon_speed ?? 3.5}s</span>
          </div>
          <input
            type="range"
            min="1.0"
            max="8.0"
            step="0.5"
            value={settings.neon_speed ?? 3.5}
            onChange={(e) => onUpdateSettings({ neon_speed: Number(e.target.value) })}
            className="w-full accent-cyan-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>1.0s (Hyper / Fast)</span>
            <span>3.5s (Balanced)</span>
            <span>8.0s (Slow / Cinematic)</span>
          </div>
        </div>
      </div>

      {/* Extreme Personalization Section 2: Border Glow & Custom Dual-Color Engine */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Palette className="w-4 h-4 text-pink-400" />
          <span>Glow Color Palettes & Custom Dual Gradient</span>
        </div>

        {/* Preset Palettes */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { id: 'cyan_purple', name: 'Neon Cyber', gradient: 'from-cyan-400 to-purple-600' },
            { id: 'aurora', name: 'Aurora', gradient: 'from-emerald-400 via-cyan-400 to-indigo-500' },
            { id: 'cyberpunk', name: 'Cyberpunk', gradient: 'from-pink-500 via-cyan-400 to-yellow-400' },
            { id: 'cosmic_violet', name: 'Cosmic Violet', gradient: 'from-violet-500 via-fuchsia-400 to-sky-400' },
            { id: 'solar_fire', name: 'Solar Ember', gradient: 'from-amber-400 via-red-500 to-orange-500' },
            { id: 'emerald', name: 'Matrix Acid', gradient: 'from-emerald-400 to-teal-500' },
            { id: 'rainbow', name: 'Spectrum', gradient: 'from-sky-400 via-purple-500 to-pink-500' },
            { id: 'sunset', name: 'Sunset Glow', gradient: 'from-orange-500 to-rose-500' },
            { id: 'electric_blue', name: 'Electric', gradient: 'from-sky-400 to-blue-600' },
            { id: 'white', name: 'Diamond', gradient: 'from-white to-zinc-400' },
            { id: 'custom', name: 'Custom Dual', gradient: 'from-cyan-400 to-pink-500' },
            { id: 'off', name: 'None (Clean)', gradient: 'from-zinc-800 to-zinc-900' },
          ].map((glow) => (
            <button
              key={glow.id}
              onClick={() => onUpdateSettings({ border_glow: glow.id as any })}
              className={`py-1.5 px-2 rounded-xl text-[10px] flex items-center gap-1.5 border transition ${
                (settings.border_glow || 'cyan_purple') === glow.id
                  ? 'border-pink-400 bg-pink-500/20 font-medium text-white'
                  : 'border-white/5 bg-black/30 text-white/60 hover:border-white/20'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full bg-gradient-to-r ${glow.gradient} shrink-0`} />
              <span className="truncate">{glow.name}</span>
            </button>
          ))}
        </div>

        {/* Custom 2-Color Pickers */}
        <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-medium text-white/90">
            <div className="flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-pink-400" />
              <span>Custom Dual-Color Gradient Engine</span>
            </div>
            {settings.border_glow !== 'custom' && (
              <button
                onClick={() => onUpdateSettings({ border_glow: 'custom' })}
                className="text-[9px] text-pink-400 underline hover:text-pink-300"
              >
                Activate Custom
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="text-[10px] text-white/60 mb-1">Primary Color</div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.neon_primary_color || '#00f0ff'}
                  onChange={(e) => onUpdateSettings({ neon_primary_color: e.target.value, border_glow: 'custom' })}
                  className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                />
                <span className="font-mono text-[10px] text-white/80">{settings.neon_primary_color || '#00f0ff'}</span>
              </div>
            </div>

            <div>
              <div className="text-[10px] text-white/60 mb-1">Secondary Color</div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.neon_secondary_color || '#ff007f'}
                  onChange={(e) => onUpdateSettings({ neon_secondary_color: e.target.value, border_glow: 'custom' })}
                  className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                />
                <span className="font-mono text-[10px] text-white/80">{settings.neon_secondary_color || '#ff007f'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Extreme Personalization Section 3: Typography & Fonts */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center justify-between font-medium text-white/90">
          <div className="flex items-center gap-2">
            <Type className="w-4 h-4 text-purple-400" />
            <span>Typography & Clock Styling</span>
          </div>
          <span className="text-[10px] text-white/50">Custom Fonts</span>
        </div>

        {/* Font Family Selector */}
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'mono', name: 'Cyber Mono', sample: '12:00' },
            { id: 'system', name: 'Clean OS', sample: '12:00' },
            { id: 'inter', name: 'Minimalist', sample: '12:00' },
            { id: 'orbitron', name: 'Sci-Fi', sample: '12:00' },
            { id: 'serif', name: 'Classic Serif', sample: '12:00' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => onUpdateSettings({ font_family: f.id as NotchFontFamily })}
              className={`p-2 rounded-xl text-left border transition ${
                (settings.font_family || 'mono') === f.id
                  ? 'border-purple-400 bg-purple-500/20 text-white font-medium'
                  : 'border-white/5 bg-black/30 text-white/60 hover:border-white/20'
              }`}
            >
              <div className="font-semibold text-[11px]">{f.name}</div>
              <div className="text-[9px] opacity-60 font-mono">{f.sample}</div>
            </button>
          ))}
        </div>

        {/* Font Size & Weight */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-white/70">Font Size</span>
              <span className="font-mono text-purple-400 font-semibold">{settings.font_size ?? 11}px</span>
            </div>
            <input
              type="range"
              min="9"
              max="15"
              step="1"
              value={settings.font_size ?? 11}
              onChange={(e) => onUpdateSettings({ font_size: Number(e.target.value) })}
              className="w-full accent-purple-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="text-[11px] text-white/70 mb-1">Font Weight</div>
            <div className="grid grid-cols-3 gap-1">
              {['normal', '600', 'bold'].map((weight) => (
                <button
                  key={weight}
                  onClick={() => onUpdateSettings({ font_weight: weight })}
                  className={`py-1 rounded-lg text-[10px] border transition ${
                    (settings.font_weight || '600') === weight
                      ? 'border-purple-400 bg-purple-500/20 text-white font-medium'
                      : 'border-white/5 bg-black/30 text-white/60 hover:border-white/20'
                  }`}
                >
                  {weight === '600' ? 'Medium' : weight === 'bold' ? 'Bold' : 'Normal'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Toggle Seconds */}
        <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
          <div className="text-[11px] text-white/80">Show Seconds in Clock (12:00:45)</div>
          <input
            type="checkbox"
            checked={Boolean(settings.show_seconds)}
            onChange={(e) => onUpdateSettings({ show_seconds: e.target.checked })}
            className="w-4 h-4 accent-purple-400 rounded cursor-pointer"
          />
        </label>
      </div>

      {/* Extreme Personalization Section 4: Laptop Bezel & Ergonomics */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Sliders className="w-4 h-4 text-emerald-400" />
          <span>Shape, Dimensions & Bezel Flare</span>
        </div>

        {/* Top Offset Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Top Offset (Height from Top Edge)</span>
            <span className="font-mono text-emerald-400 font-semibold">{settings.offset_y}px</span>
          </div>
          <input
            type="range"
            min="0"
            max="80"
            step="1"
            value={settings.offset_y}
            onChange={(e) => onUpdateSettings({ offset_y: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>0px (Bezel Blend)</span>
            <span>40px</span>
            <span>80px (Floating)</span>
          </div>
        </div>

        {/* Laptop Ear Flare Size */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Laptop Top Bezel Ear Flare Size</span>
            <span className="font-mono text-emerald-400 font-semibold">{earSize}px</span>
          </div>
          <input
            type="range"
            min="6"
            max="24"
            step="1"
            value={earSize}
            onChange={(e) => onUpdateSettings({ ear_size: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>6px (Subtle Ear)</span>
            <span>12px (MacBook Blend)</span>
            <span>24px (Wide Smooth Ear)</span>
          </div>
        </div>

        {/* Idle Width Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Idle Notch Width</span>
            <span className="font-mono text-emerald-400 font-semibold">{settings.notch_width}px</span>
          </div>
          <input
            type="range"
            min="180"
            max="380"
            step="5"
            value={settings.notch_width}
            onChange={(e) => onUpdateSettings({ notch_width: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>

        {/* Idle Height Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Idle Notch Height</span>
            <span className="font-mono text-emerald-400 font-semibold">{settings.notch_height}px</span>
          </div>
          <input
            type="range"
            min="26"
            max="58"
            step="2"
            value={settings.notch_height}
            onChange={(e) => onUpdateSettings({ notch_height: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>

        {/* Corner Radius Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Corner Curve Radius</span>
            <span className="font-mono text-emerald-400 font-semibold">{settings.border_radius}px</span>
          </div>
          <input
            type="range"
            min="6"
            max="30"
            step="1"
            value={settings.border_radius}
            onChange={(e) => onUpdateSettings({ border_radius: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>

        {/* Neon Light Thickness Slider */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Neon Light Stroke Thickness</span>
            <span className="font-mono text-emerald-400 font-semibold">{neonThickness}px</span>
          </div>
          <input
            type="range"
            min="1.0"
            max="6.0"
            step="0.2"
            value={neonThickness}
            onChange={(e) => onUpdateSettings({ neon_thickness: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>

        {/* Neon Blur & Ambient Glow Intensity */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium">Neon Ambient Glow Blur & Spread</span>
            <span className="font-mono text-emerald-400 font-semibold">{neonGlowIntensity}px</span>
          </div>
          <input
            type="range"
            min="1.0"
            max="10.0"
            step="0.5"
            value={neonGlowIntensity}
            onChange={(e) => onUpdateSettings({ neon_glow_intensity: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>
      </div>

      {/* Extreme Personalization Section 5: Feature Switchers & Toggles */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-2.5">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Layers className="w-4 h-4 text-amber-400" />
          <span>Feature Switchers & System Toggles</span>
        </div>

        {/* Fullscreen Video / Media / Meeting Auto-Hide */}
        <label className="flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-amber-400" />
            <div>
              <div className="font-medium text-white/90">Smart Fullscreen Auto-Hide</div>
              <div className="text-[10px] text-white/50">Hide instantly during YouTube fullscreen videos, calls, meetings, & games; restore on tab switch</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.fullscreen_autohide}
            onChange={(e) => onUpdateSettings({ fullscreen_autohide: e.target.checked })}
            className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
          />
        </label>

        {/* Brand Badge */}
        <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
          <div>
            <div className="font-medium text-white/90">Show INSANE Brand Badge</div>
            <div className="text-[10px] text-white/50">Display INSANE badge in resting notch pill</div>
          </div>
          <input
            type="checkbox"
            checked={settings.show_brand_badge !== false}
            onChange={(e) => onUpdateSettings({ show_brand_badge: e.target.checked })}
            className="w-4 h-4 accent-sky-400 rounded cursor-pointer"
          />
        </label>

        {/* Battery Percentage */}
        <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
          <div>
            <div className="font-medium text-white/90">Show Battery Percentage Number</div>
            <div className="text-[10px] text-white/50">Show numerical percentage next to battery capsule</div>
          </div>
          <input
            type="checkbox"
            checked={settings.show_battery_pct !== false}
            onChange={(e) => onUpdateSettings({ show_battery_pct: e.target.checked })}
            className="w-4 h-4 accent-sky-400 rounded cursor-pointer"
          />
        </label>

        {/* Equalizer Soundwaves */}
        <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
          <div>
            <div className="font-medium text-white/90">Show Audio Soundwave Equalizer</div>
            <div className="text-[10px] text-white/50">Animate equalizer bars when music/video is playing</div>
          </div>
          <input
            type="checkbox"
            checked={settings.show_equalizer !== false}
            onChange={(e) => onUpdateSettings({ show_equalizer: e.target.checked })}
            className="w-4 h-4 accent-sky-400 rounded cursor-pointer"
          />
        </label>

        {/* Minimal Resource Mode */}
        <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-rose-400" />
            <div>
              <div className="font-medium text-white/90">Minimal Resource Mode</div>
              <div className="text-[10px] text-white/50">Slow down background polling (&lt;50 MB RAM)</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.minimal_resource_mode}
            onChange={(e) => onUpdateSettings({ minimal_resource_mode: e.target.checked })}
            className="w-4 h-4 accent-rose-400 rounded cursor-pointer"
          />
        </label>
      </div>

      {/* Startup & Behaviour Section */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Power className="w-4 h-4 text-emerald-400" />
          <span>Startup &amp; Behaviour</span>
        </div>

        {/* Startup with Windows toggle */}
        <label className="flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2">
            <Power className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="font-medium text-white/90">Launch at Windows Startup</div>
              <div className="text-[10px] text-white/50">
                {startupEnabled
                  ? '✅ Registered in HKCU\\Run — notch starts automatically on login'
                  : 'Register INSANE Notch to auto-start when you sign in to Windows'}
              </div>
            </div>
          </div>
          <button
            onClick={() => handleToggleStartup(!startupEnabled)}
            disabled={startupLoading}
            className={`relative w-10 h-5 rounded-full transition-colors duration-200 focus:outline-none ${
              startupEnabled ? 'bg-emerald-500' : 'bg-white/20'
            } ${startupLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                startupEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </label>

        {/* Auto-collapse delay slider */}
        <div className="pt-2 border-t border-white/5">
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-white/70 font-medium flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-sky-400" />
              Auto-Collapse Delay (after cursor leaves)
            </span>
            <span className="font-mono text-sky-400 font-semibold">{settings.auto_collapse_ms}ms</span>
          </div>
          <input
            type="range"
            min="50"
            max="1000"
            step="50"
            value={settings.auto_collapse_ms}
            onChange={(e) => onUpdateSettings({ auto_collapse_ms: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/40 mt-0.5">
            <span>50ms (Instant)</span>
            <span>100ms (Default)</span>
            <span>1000ms (Relaxed)</span>
          </div>
        </div>

        {/* Quit Application Button */}
        <div className="pt-2.5 border-t border-white/10 flex items-center justify-between">
          <div>
            <div className="font-medium text-white/90 text-xs">Terminate &amp; Exit INSANE Notch</div>
            <div className="text-[10px] text-white/50">Stop all background services and close notch completely</div>
          </div>
          <button
            onClick={async () => {
              if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
                const { invoke } = await import('@tauri-apps/api/core');
                await invoke('terminate_app');
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-300 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
            title="Terminate application process immediately"
          >
            <Power className="w-3.5 h-3.5" />
            <span>Quit Notch</span>
          </button>
        </div>
      </div>

      {/* Notification Animation Tester */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium text-white/90">
            <Bell className="w-4 h-4 text-sky-400" />
            <span>Interactive Notification Animation Tester</span>
          </div>
          <span className="text-[10px] text-white/50">Real-Time Alert Preview</span>
        </div>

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

          <button
            onClick={() => handleTestNotification('microphone', 'Microphone Active', 'Google Chrome is actively accessing your microphone.')}
            className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
              notifSent === 'microphone' ? 'bg-amber-500/30 border-amber-400 text-white' : 'bg-black/30 border-white/10 hover:border-white/20 text-white/80'
            }`}
          >
            <Mic className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-[11px]">Microphone Active</div>
              <div className="text-[9px] text-white/50 truncate">Chrome recording audio...</div>
            </div>
          </button>

          <button
            onClick={() => handleTestNotification('camera', 'Webcam Active', 'Windows Camera / Zoom is currently accessing video stream.')}
            className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
              notifSent === 'camera' ? 'bg-emerald-500/30 border-emerald-400 text-white' : 'bg-black/30 border-white/10 hover:border-white/20 text-white/80'
            }`}
          >
            <Camera className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-[11px]">Webcam Active</div>
              <div className="text-[9px] text-white/50 truncate">Video stream active...</div>
            </div>
          </button>

          <button
            onClick={() => handleTestNotification('location', 'Location Accessed', 'Windows Maps is accessing your precise GPS coordinates.')}
            className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
              notifSent === 'location' ? 'bg-indigo-500/30 border-indigo-400 text-white' : 'bg-black/30 border-white/10 hover:border-white/20 text-white/80'
            }`}
          >
            <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-[11px]">Location Accessed</div>
              <div className="text-[9px] text-white/50 truncate">GPS coordinates lookup...</div>
            </div>
          </button>
        </div>
      </div>

      {/* Section: Themes */}
      <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
        <div className="flex items-center gap-2 font-medium text-white/90">
          <Palette className="w-4 h-4 text-purple-400" />
          <span>Surface Visual Theme</span>
        </div>
        <ThemeSelector
          currentTheme={settings.theme}
          onSelectTheme={(theme) => onUpdateSettings({ theme })}
        />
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

      {/* Privacy & 1-Click Wipe */}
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

      {/* Cryptographic Signed Updates */}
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
    </div>
  );
};
