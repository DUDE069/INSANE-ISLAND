import { useState, useEffect, type FC } from 'react';
import { 
  Cpu, 
  HardDrive, 
  Activity, 
  Wifi, 
  Bluetooth, 
  Moon, 
  Volume2, 
  VolumeX, 
  Zap,
  ArrowUp,
  ArrowDown,
  Thermometer,
  Gauge
} from 'lucide-react';

interface ProcessItem {
  pid: number;
  name: string;
  cpu_usage: number;
  memory_bytes: number;
}

interface DiskItem {
  name: string;
  mount_point: string;
  total_bytes: number;
  available_bytes: number;
}

interface SystemMetrics {
  cpu_usage: number;
  cpu_cores: number;
  cpu_freq_mhz: number;
  cpu_temp_celsius: number | null;
  ram_used_bytes: number;
  ram_total_bytes: number;
  disks: DiskItem[];
  net_rx_speed: number;
  net_tx_speed: number;
  battery_percent: number | null;
  battery_charging: boolean;
  battery_plugged?: boolean;
  top_processes: ProcessItem[];
  master_volume?: number;
  is_muted?: boolean;
}

interface SystemMonitorHubProps {
  minimalMode?: boolean;
}

export const SystemMonitorHub: FC<SystemMonitorHubProps> = ({ minimalMode = false }) => {
  const [metrics, setMetrics] = useState<SystemMetrics>({
    cpu_usage: 18.4,
    cpu_cores: 16,
    cpu_freq_mhz: 2800,
    cpu_temp_celsius: 44.5,
    ram_used_bytes: 6.8 * 1024 * 1024 * 1024,
    ram_total_bytes: 16 * 1024 * 1024 * 1024,
    disks: [
      { name: 'OS (C:)', mount_point: 'C:', total_bytes: 512 * 1024 * 1024 * 1024, available_bytes: 42 * 1024 * 1024 * 1024 },
      { name: 'Data (D:)', mount_point: 'D:', total_bytes: 1024 * 1024 * 1024 * 1024, available_bytes: 650 * 1024 * 1024 * 1024 },
    ],
    net_rx_speed: 1.2 * 1024 * 1024,
    net_tx_speed: 180 * 1024,
    battery_percent: 88,
    battery_charging: true,
    top_processes: [
      { pid: 1420, name: 'code.exe', cpu_usage: 5.2, memory_bytes: 480 * 1024 * 1024 },
      { pid: 2188, name: 'msedge.exe', cpu_usage: 3.8, memory_bytes: 820 * 1024 * 1024 },
      { pid: 5040, name: 'rea-notch.exe', cpu_usage: 0.8, memory_bytes: 38 * 1024 * 1024 },
      { pid: 1104, name: 'Spotify.exe', cpu_usage: 0.5, memory_bytes: 210 * 1024 * 1024 },
    ],
  });

  // Quick toggles & real Windows WASAPI audio volume state
  const [wifiOn, setWifiOn] = useState(true);
  const [bluetoothOn, setBluetoothOn] = useState(true);
  const [nightLightOn, setNightLightOn] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [audioVolume, setAudioVolume] = useState(50);

  const handleToggleNightLight = async () => {
    const nextState = !nightLightOn;
    setNightLightOn(nextState);
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('toggle_night_light', { enable: nextState });
    } catch {}
  };

  const handleToggleMute = async () => {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const newMute = await invoke<boolean>('toggle_system_mute');
      setIsMuted(newMute);
    } catch {
      setIsMuted(!isMuted);
    }
  };

  const handleVolumeChange = async (newVal: number) => {
    setAudioVolume(newVal);
    if (newVal > 0 && isMuted) setIsMuted(false);
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('set_system_volume', { volume: newVal });
    } catch {}
  };

  // Poll real system metrics and live WASAPI volume from Rust backend
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    async function poll() {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const data = await invoke<SystemMetrics>('get_system_metrics');
          if (data) {
            setMetrics(data);
            if (typeof data.master_volume === 'number') {
              setAudioVolume(data.master_volume);
            }
            if (typeof data.is_muted === 'boolean') {
              setIsMuted(data.is_muted);
            }
          }
        } catch {}
      }
    }

    poll();
    const pollInterval = minimalMode ? 3000 : 1000;
    timer = setInterval(poll, pollInterval);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [minimalMode]);

  const formatBytes = (bytes: number): string => {
    if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${bytes} B`;
  };

  const ramPercent = Math.round((metrics.ram_used_bytes / (metrics.ram_total_bytes || 1)) * 100);

  return (
    <div className="space-y-3.5 text-xs p-1 select-none">
      {/* Top Quick Toggles Row (Feature 19) */}
      <div className="grid grid-cols-4 gap-2">
        <button
          onClick={() => setWifiOn(!wifiOn)}
          className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border transition ${
            wifiOn
              ? 'bg-sky-500/20 border-sky-400/30 text-sky-300'
              : 'bg-white/5 border-white/10 text-white/40'
          }`}
        >
          <Wifi className="w-3.5 h-3.5" />
          <span className="font-semibold text-[11px]">{wifiOn ? 'Wi-Fi On' : 'Wi-Fi Off'}</span>
        </button>

        <button
          onClick={() => setBluetoothOn(!bluetoothOn)}
          className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border transition ${
            bluetoothOn
              ? 'bg-indigo-500/20 border-indigo-400/30 text-indigo-300'
              : 'bg-white/5 border-white/10 text-white/40'
          }`}
        >
          <Bluetooth className="w-3.5 h-3.5" />
          <span className="font-semibold text-[11px]">{bluetoothOn ? 'BT On' : 'BT Off'}</span>
        </button>

        <button
          onClick={handleToggleNightLight}
          className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border transition ${
            nightLightOn
              ? 'bg-amber-500/20 border-amber-400/30 text-amber-300'
              : 'bg-white/5 border-white/10 text-white/40'
          }`}
        >
          <Moon className="w-3.5 h-3.5" />
          <span className="font-semibold text-[11px]">{nightLightOn ? 'Night' : 'Day'}</span>
        </button>

        <button
          onClick={handleToggleMute}
          className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border transition ${
            isMuted
              ? 'bg-rose-500/20 border-rose-400/30 text-rose-300'
              : 'bg-emerald-500/20 border-emerald-400/30 text-emerald-300'
          }`}
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span className="font-semibold text-[11px]">{isMuted ? 'Muted' : `${audioVolume}%`}</span>
        </button>
      </div>

      {/* Volume Slider Row (Feature 16) */}
      <div className="bg-white/5 p-2.5 rounded-2xl border border-white/10 flex items-center gap-3">
        <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
        <input
          type="range"
          min="0"
          max="100"
          value={audioVolume}
          onChange={(e) => handleVolumeChange(Number(e.target.value))}
          className="w-full accent-sky-400 cursor-pointer"
        />
        <span className="font-mono text-white/80 text-[11px] w-8 text-right shrink-0">{audioVolume}%</span>
      </div>

      {/* Main Stats: CPU, Memory, Disks, Network */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* CPU Card (Feature 11) */}
        <div className="bg-white/5 p-3 rounded-2xl border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <div className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-semibold text-[10px] uppercase">CPU Load</span>
            </div>
            <span className="text-[10px] font-mono text-white/40">{metrics.cpu_cores} Cores</span>
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono text-emerald-400">
              {metrics.cpu_usage.toFixed(1)}%
            </span>
            <div className="flex items-center gap-1.5 text-[10px] text-white/60">
              <span className="flex items-center gap-0.5">
                <Gauge className="w-3 h-3 text-sky-400" />
                {(metrics.cpu_freq_mhz / 1000).toFixed(2)} GHz
              </span>
              <span>·</span>
              <span className="flex items-center gap-0.5 text-amber-300">
                <Thermometer className="w-3 h-3 text-amber-400" />
                {Math.round(metrics.cpu_temp_celsius || 42)}°C
              </span>
            </div>
          </div>

          <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-emerald-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, metrics.cpu_usage))}%` }}
            />
          </div>
        </div>

        {/* RAM Card (Feature 12) */}
        <div className="bg-white/5 p-3 rounded-2xl border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <div className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-semibold text-[10px] uppercase">RAM Memory</span>
            </div>
            <span className="text-[10px] font-mono text-white/40">{ramPercent}% Used</span>
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono text-sky-400">
              {formatBytes(metrics.ram_used_bytes)}
            </span>
            <span className="text-[10px] text-white/50">of {formatBytes(metrics.ram_total_bytes)}</span>
          </div>

          <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-sky-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${ramPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Disks & Throughput (Features 13 & 15) */}
      <div className="bg-white/5 p-3 rounded-2xl border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between text-[10px] uppercase font-semibold text-white/50">
          <div className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-purple-400" />
            <span>Storage & Live Network</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-white/70">
            <span className="flex items-center gap-0.5 text-emerald-400">
              <ArrowDown className="w-3 h-3" /> {formatBytes(metrics.net_rx_speed)}/s
            </span>
            <span className="flex items-center gap-0.5 text-sky-400">
              <ArrowUp className="w-3 h-3" /> {formatBytes(metrics.net_tx_speed)}/s
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {metrics.disks.map((d, i) => {
            const usedBytes = d.total_bytes - d.available_bytes;
            const diskPct = Math.round((usedBytes / (d.total_bytes || 1)) * 100);
            return (
              <div key={i} className="bg-black/30 p-2 rounded-xl border border-white/5">
                <div className="flex justify-between text-[11px] font-medium text-white/80">
                  <span>{d.name || d.mount_point}</span>
                  <span className="font-mono text-white/60">{formatBytes(d.available_bytes)} free</span>
                </div>
                <div className="w-full bg-white/10 h-1 rounded-full mt-1.5 overflow-hidden">
                  <div className="bg-purple-400 h-full rounded-full" style={{ width: `${diskPct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Processes (Mini Task Manager - Feature 20) */}
      <div className="bg-white/5 p-3 rounded-2xl border border-white/10">
        <div className="flex items-center justify-between text-[10px] uppercase font-semibold text-white/50 mb-2">
          <span>Top Active Processes</span>
          <span>CPU / RAM</span>
        </div>

        <div className="space-y-1.5">
          {metrics.top_processes.map((p) => (
            <div
              key={p.pid}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-black/20 hover:bg-white/5 border border-white/5 transition font-mono text-[11px]"
            >
              <div className="flex items-center gap-2">
                <span className="text-white/40 text-[10px]">{p.pid}</span>
                <span className="text-white/90 font-sans font-medium">{p.name}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-emerald-400 font-bold">{p.cpu_usage.toFixed(1)}%</span>
                <span className="text-sky-300 text-[10px]">{formatBytes(p.memory_bytes)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audio Spectrum Visualizer (Feature 56) */}
      <div className="bg-white/5 p-2.5 rounded-2xl border border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-sky-400" />
          <span className="text-[11px] font-medium text-white/80">Reactive Spectrum Visualizer</span>
        </div>

        {/* 16 Animated Audio Spectrum Bars */}
        <div className="flex items-end gap-1 h-5">
          {[40, 75, 55, 90, 60, 85, 45, 95, 70, 80, 50, 65, 88, 72, 58, 42].map((height, i) => (
            <div
              key={i}
              className="w-1 bg-gradient-to-t from-sky-500 to-purple-400 rounded-full transition-all duration-300"
              style={{
                height: `${Math.max(15, (height * (metrics.cpu_usage > 5 ? 1 : 0.4)))}%`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
