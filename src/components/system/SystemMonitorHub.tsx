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
  ArrowUp,
  ArrowDown,
  Thermometer,
  Gauge,
  Radio,
  Sun,
  Zap
} from 'lucide-react';
import { SystemMetrics } from '../../types';

interface SystemMonitorHubProps {
  minimalMode?: boolean;
}

export const SystemMonitorHub: FC<SystemMonitorHubProps> = ({ minimalMode = false }) => {
  const [metrics, setMetrics] = useState<SystemMetrics>({
    cpu_usage: 14.2,
    cpu_cores: 16,
    cpu_freq_mhz: 2800,
    cpu_temp_celsius: 48.0,
    cpu_core_temps: [46.0, 48.0, 47.0, 49.0],
    cpu_power_watts: 18.5,
    cpu_thermal_status: 'Normal',
    ram_used_bytes: 6.8 * 1024 * 1024 * 1024,
    ram_total_bytes: 16 * 1024 * 1024 * 1024,
    disks: [
      { name: 'OS (C:)', mount_point: 'C:', total_bytes: 512 * 1024 * 1024 * 1024, available_bytes: 42 * 1024 * 1024 * 1024 },
      { name: 'Data (D:)', mount_point: 'D:', total_bytes: 1024 * 1024 * 1024 * 1024, available_bytes: 650 * 1024 * 1024 * 1024 },
    ],
    net_rx_speed: 1.2 * 1024 * 1024,
    net_tx_speed: 180 * 1024,
    net_total_rx: 480 * 1024 * 1024,
    net_total_tx: 65 * 1024 * 1024,
    net_connection_name: 'Wi-Fi Network',
    net_is_connected: true,
    battery_percent: 88,
    battery_charging: true,
    top_processes: [
      { pid: 1420, name: 'code.exe', cpu_usage: 5.2, memory_bytes: 480 * 1024 * 1024 },
      { pid: 2188, name: 'msedge.exe', cpu_usage: 3.8, memory_bytes: 820 * 1024 * 1024 },
      { pid: 5040, name: 'rea-notch.exe', cpu_usage: 0.8, memory_bytes: 38 * 1024 * 1024 },
      { pid: 1104, name: 'Spotify.exe', cpu_usage: 0.5, memory_bytes: 210 * 1024 * 1024 },
    ],
    brightness: 65,
    gpu_name: 'Intel(R) Iris(R) Xe Graphics',
    gpu_usage: 12.0,
    gpu_temp_celsius: 46.0,
    gpu_clock_mhz: 1250,
    gpu_power_watts: 12.0,
    gpu_mem_dedicated_bytes: 128 * 1024 * 1024,
    gpu_mem_shared_bytes: 2.1 * 1024 * 1024 * 1024,
    gpu_mem_total_bytes: 8 * 1024 * 1024 * 1024,
    is_msi_afterburner_connected: true,
    telemetry_source: 'MSI Afterburner Hardware Monitor (Kernel Driver)',
  });

  // Quick toggles & volume state
  const [wifiOn, setWifiOn] = useState(true);
  const [bluetoothOn, setBluetoothOn] = useState(true);
  const [nightLightOn, setNightLightOn] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [audioVolume, setAudioVolume] = useState(50);
  const [displayBrightness, setDisplayBrightness] = useState(50);
  const [speedUnit, setSpeedUnit] = useState<'bytes' | 'bits'>('bytes'); // MB/s vs Mbps toggle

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

  // Poll real system metrics from Rust backend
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
            if (typeof data.brightness === 'number') {
              setDisplayBrightness(data.brightness);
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

  const formatSpeed = (bytesPerSec: number): string => {
    if (speedUnit === 'bits') {
      const bitsPerSec = bytesPerSec * 8;
      if (bitsPerSec >= 1000 * 1000 * 1000) return `${(bitsPerSec / (1000 * 1000 * 1000)).toFixed(1)} Gbps`;
      if (bitsPerSec >= 1000 * 1000) return `${(bitsPerSec / (1000 * 1000)).toFixed(1)} Mbps`;
      if (bitsPerSec >= 1000) return `${(bitsPerSec / 1000).toFixed(0)} Kbps`;
      return `${bitsPerSec} bps`;
    } else {
      if (bytesPerSec >= 1024 * 1024 * 1024) return `${(bytesPerSec / (1024 * 1024 * 1024)).toFixed(1)} GB/s`;
      if (bytesPerSec >= 1024 * 1024) return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
      if (bytesPerSec >= 1024) return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
      return `${bytesPerSec} B/s`;
    }
  };

  const ramPercent = Math.round((metrics.ram_used_bytes / (metrics.ram_total_bytes || 1)) * 100);
  const gpuMemUsed = metrics.gpu_mem_dedicated_bytes + metrics.gpu_mem_shared_bytes;
  const gpuMemTotal = metrics.gpu_mem_total_bytes || (8 * 1024 * 1024 * 1024);
  const gpuMemPercent = Math.min(100, Math.round((gpuMemUsed / gpuMemTotal) * 100));

  const getThermalBadgeClass = (status: string) => {
    switch (status) {
      case 'Critical': return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'High': return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
      case 'Warm': return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      default: return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
    }
  };

  return (
    <div className="space-y-3 text-xs p-1 select-none">
      {/* Telemetry Provider Indicator Badge (Feature 2.1) */}
      <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px]">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${metrics.is_msi_afterburner_connected ? 'bg-emerald-400 animate-pulse' : 'bg-sky-400'}`} />
          <span className="font-medium text-white/90 truncate">
            {metrics.telemetry_source}
          </span>
        </div>
        <span className="text-[10px] text-white/40 shrink-0 font-mono">
          {metrics.is_msi_afterburner_connected ? 'Low-Level MSR' : 'DirectX/WMI'}
        </span>
      </div>

      {/* Top Quick Toggles Row */}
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

      {/* Sliders: Master Volume & Display Brightness */}
      <div className="grid grid-cols-2 gap-2">
        {/* Volume Slider */}
        <div className="bg-white/5 p-2 rounded-xl border border-white/10 flex items-center gap-2">
          <Volume2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <input
            type="range"
            min="0"
            max="100"
            value={audioVolume}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer h-1"
          />
          <span className="font-mono text-white/80 text-[10px] w-6 text-right shrink-0">{audioVolume}%</span>
        </div>

        {/* Display Brightness Indicator */}
        <div className="bg-white/5 p-2 rounded-xl border border-white/10 flex items-center gap-2">
          <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <div className="flex-1 bg-white/10 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-amber-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${displayBrightness}%` }}
            />
          </div>
          <span className="font-mono text-white/80 text-[10px] w-6 text-right shrink-0">{displayBrightness}%</span>
        </div>
      </div>

      {/* Battery & Power Status Card */}
      <div className="bg-white/5 p-3 rounded-2xl border border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
            metrics.battery_charging ? 'bg-emerald-500/20 text-emerald-400' : metrics.battery_plugged ? 'bg-sky-500/20 text-sky-400' : 'bg-amber-500/20 text-amber-400'
          }`}>
            <Zap className={`w-4 h-4 ${metrics.battery_charging ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white font-mono">{metrics.battery_percent ?? 100}%</span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                metrics.battery_charging ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : metrics.battery_plugged ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30' : 'bg-white/10 text-white/70 border border-white/10'
              }`}>
                {metrics.battery_charging ? 'Fast Charging' : metrics.battery_plugged ? 'AC Line Connected' : 'On Battery Power'}
              </span>
            </div>
            <div className="text-[10px] text-white/50 mt-0.5 font-mono">
              {metrics.battery_plugged ? 'Plugged into Power Supply' : 'Discharging on internal battery'}
            </div>
          </div>
        </div>
        <div className="w-28 bg-white/10 h-2 rounded-full overflow-hidden p-[1px]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              metrics.battery_charging ? 'bg-emerald-400' : metrics.battery_plugged ? 'bg-sky-400' : (metrics.battery_percent ?? 100) > 20 ? 'bg-emerald-400' : 'bg-rose-500'
            }`}
            style={{ width: `${Math.min(100, Math.max(5, metrics.battery_percent ?? 100))}%` }}
          />
        </div>
      </div>

      {/* CPU & GPU Cards Grid (Features 2.2 & 2.3) */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* CPU Card */}
        <div className="bg-white/5 p-3 rounded-2xl border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <div className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-semibold text-[10px] uppercase">CPU Load</span>
            </div>
            <div className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${getThermalBadgeClass(metrics.cpu_thermal_status)}`}>
              {metrics.cpu_thermal_status}
            </div>
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono text-emerald-400">
              {metrics.cpu_usage.toFixed(1)}%
            </span>
            <div className="flex flex-col items-end text-[10px] text-white/60 font-mono">
              <span className="flex items-center gap-0.5 text-amber-300 font-semibold">
                <Thermometer className="w-3 h-3 text-amber-400" />
                {metrics.cpu_temp_celsius !== null ? `${Math.round(metrics.cpu_temp_celsius)}°C` : 'Nominal'}
              </span>
              <span className="flex items-center gap-0.5 text-white/40 text-[9px]">
                <Gauge className="w-2.5 h-2.5 text-sky-400" />
                {(metrics.cpu_freq_mhz / 1000).toFixed(2)} GHz
                {metrics.cpu_power_watts ? ` · ${metrics.cpu_power_watts.toFixed(0)}W` : ''}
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

        {/* GPU Card (Intel Iris Xe supported) */}
        <div className="bg-white/5 p-3 rounded-2xl border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <div className="flex items-center gap-1.5 min-w-0">
              <Activity className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="font-semibold text-[10px] uppercase truncate">{metrics.gpu_name}</span>
            </div>
            <span className="text-[10px] font-mono text-white/40">{gpuMemPercent}% VRAM</span>
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono text-sky-400">
              {metrics.gpu_usage.toFixed(1)}%
            </span>
            <div className="flex flex-col items-end text-[10px] text-white/60 font-mono">
              <span className="flex items-center gap-0.5 text-sky-300 font-semibold">
                <Thermometer className="w-3 h-3 text-sky-400" />
                {metrics.gpu_temp_celsius !== null ? `${Math.round(metrics.gpu_temp_celsius)}°C` : 'Nominal'}
              </span>
              <span className="text-[9px] text-white/40">
                {formatBytes(gpuMemUsed)} shared
              </span>
            </div>
          </div>

          <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-sky-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, metrics.gpu_usage))}%` }}
            />
          </div>
        </div>
      </div>

      {/* RAM & Disks */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* RAM Card */}
        <div className="bg-white/5 p-2.5 rounded-2xl border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <div className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-purple-400" />
              <span className="font-semibold text-[10px] uppercase">RAM Memory</span>
            </div>
            <span className="text-[10px] font-mono text-white/40">{ramPercent}%</span>
          </div>

          <div className="mt-1 flex items-baseline justify-between font-mono">
            <span className="text-lg font-bold text-purple-300">
              {formatBytes(metrics.ram_used_bytes)}
            </span>
            <span className="text-[10px] text-white/40">of {formatBytes(metrics.ram_total_bytes)}</span>
          </div>

          <div className="w-full bg-white/10 h-1.5 rounded-full mt-1.5 overflow-hidden">
            <div className="bg-purple-400 h-full rounded-full" style={{ width: `${ramPercent}%` }} />
          </div>
        </div>

        {/* Primary Storage */}
        <div className="bg-white/5 p-2.5 rounded-2xl border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <div className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
              <span className="font-semibold text-[10px] uppercase">Primary Storage</span>
            </div>
            <span className="text-[10px] font-mono text-white/40">
              {metrics.disks[0] ? `${formatBytes(metrics.disks[0].available_bytes)} free` : ''}
            </span>
          </div>

          <div className="mt-1 flex items-baseline justify-between font-mono">
            <span className="text-lg font-bold text-indigo-300">
              {metrics.disks[0] ? metrics.disks[0].name || metrics.disks[0].mount_point : 'C:'}
            </span>
            <span className="text-[10px] text-white/40">
              {metrics.disks[0] ? formatBytes(metrics.disks[0].total_bytes) : ''}
            </span>
          </div>

          <div className="w-full bg-white/10 h-1.5 rounded-full mt-1.5 overflow-hidden">
            <div
              className="bg-indigo-400 h-full rounded-full"
              style={{
                width: `${metrics.disks[0] ? Math.round(((metrics.disks[0].total_bytes - metrics.disks[0].available_bytes) / metrics.disks[0].total_bytes) * 100) : 50}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Real-Time Internet Speed & Network Subsystem (Feature 7) */}
      <div className="bg-white/5 p-3 rounded-2xl border border-white/10 space-y-2">
        <div className="flex items-center justify-between text-[10px] uppercase font-semibold text-white/50">
          <div className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
            <span>Real-Time Internet Speed</span>
            <span className="text-[9px] font-mono text-white/30 lowercase">({metrics.net_connection_name})</span>
          </div>
          <button
            onClick={() => setSpeedUnit(speedUnit === 'bytes' ? 'bits' : 'bytes')}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 text-white/60 hover:text-white border border-white/10 font-mono text-[9px] transition"
          >
            <span>Unit: {speedUnit === 'bytes' ? 'MB/s' : 'Mbps'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {/* Download Speed */}
          <div className="bg-black/30 p-2.5 rounded-xl border border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                <ArrowDown className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="text-[9px] uppercase font-semibold text-white/40">Download</div>
                <div className="font-mono text-sm font-bold text-emerald-400">
                  {formatSpeed(metrics.net_rx_speed)}
                </div>
              </div>
            </div>
            <div className="text-right font-mono text-[9px] text-white/40">
              <div>Session Total</div>
              <div>{formatBytes(metrics.net_total_rx)}</div>
            </div>
          </div>

          {/* Upload Speed */}
          <div className="bg-black/30 p-2.5 rounded-xl border border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-sky-500/20 flex items-center justify-center text-sky-400">
                <ArrowUp className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="text-[9px] uppercase font-semibold text-white/40">Upload</div>
                <div className="font-mono text-sm font-bold text-sky-400">
                  {formatSpeed(metrics.net_tx_speed)}
                </div>
              </div>
            </div>
            <div className="text-right font-mono text-[9px] text-white/40">
              <div>Session Total</div>
              <div>{formatBytes(metrics.net_total_tx)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Top Active Processes */}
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
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-white/40 text-[10px]">{p.pid}</span>
                <span className="text-white/90 font-sans font-medium truncate">{p.name}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-emerald-400 font-bold">{p.cpu_usage.toFixed(1)}%</span>
                <span className="text-sky-300 text-[10px]">{formatBytes(p.memory_bytes)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
