export type Theme = 'oled' | 'acrylic' | 'light' | 'midnight' | 'liquid_glass';

export type NotchStyle = 'bezel' | 'floating';

export type BorderGlowStyle = 'rainbow' | 'cyan_purple' | 'emerald' | 'sunset' | 'electric_blue' | 'white' | 'aurora' | 'cyberpunk' | 'cosmic_violet' | 'solar_fire' | 'custom' | 'off';

export type NeonAnimation = 'beam' | 'bubble' | 'blink' | 'orbit' | 'pulse' | 'wave' | 'chroma' | 'strobe' | 'supernova' | 'twilight_flow' | 'static';

export type NotchFontFamily = 'system' | 'mono' | 'orbitron' | 'inter' | 'serif';

export type IslandState = 'idle' | 'dock' | 'popover' | 'alert' | 'expanded';

export type PopoverType = 'clipboard' | 'fileshelf' | 'apps' | 'notes' | 'media' | null;

export type TabType = 'home' | 'launcher' | 'system' | 'utilities' | 'media' | 'notes' | 'ai' | 'connect' | 'personalization' | 'settings' | 'console';

export interface IslandAlert {
  id: string;
  type: 
    | 'battery' 
    | 'charging' 
    | 'media' 
    | 'clipboard' 
    | 'timer' 
    | 'volume' 
    | 'brightness'
    | 'microphone'
    | 'camera'
    | 'location'
    | 'usb'
    | 'download'
    | 'download_complete'
    | 'thermal_warning'
    | 'cpu_alert'
    | 'gpu_alert'
    | 'quick_note'
    | 'notification'
    | 'wifi' 
    | 'general';
  title: string;
  subtitle: string;
  icon?: string;
  durationMs?: number;
  level?: number;
  direction?: 'inside_to_outside' | 'outside_to_inside';
}

export interface QuickNote {
  id: number;
  title: string;
  content: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export type SystemActivityType =
  | 'volume_up'
  | 'volume_down'
  | 'brightness_up'
  | 'brightness_down'
  | 'microphone'
  | 'camera'
  | 'location'
  | 'usb'
  | 'download'
  | 'download_complete'
  | 'thermal_warning'
  | 'cpu_alert'
  | 'gpu_alert'
  | 'network_active'
  | 'quick_note'
  | 'notification'
  | 'idle';

export interface ProcessItem {
  pid: number;
  name: string;
  cpu_usage: number;
  memory_bytes: number;
}

export interface DiskItem {
  name: string;
  mount_point: string;
  total_bytes: number;
  available_bytes: number;
}

export interface SystemMetrics {
  cpu_usage: number;
  cpu_cores: number;
  cpu_freq_mhz: number;
  cpu_temp_celsius: number | null;
  cpu_core_temps: number[];
  cpu_power_watts: number | null;
  cpu_thermal_status: string;
  ram_used_bytes: number;
  ram_total_bytes: number;
  disks: DiskItem[];
  net_rx_speed: number;
  net_tx_speed: number;
  net_total_rx: number;
  net_total_tx: number;
  net_connection_name: string;
  net_is_connected: boolean;
  battery_percent: number | null;
  battery_charging: boolean;
  battery_plugged?: boolean;
  uptime_seconds?: number;
  top_processes: ProcessItem[];
  master_volume?: number;
  is_muted?: boolean;
  brightness?: number;
  // GPU telemetry
  gpu_name: string;
  gpu_usage: number;
  gpu_temp_celsius: number | null;
  gpu_clock_mhz: number;
  gpu_power_watts: number | null;
  gpu_mem_dedicated_bytes: number;
  gpu_mem_shared_bytes: number;
  gpu_mem_total_bytes: number;
  is_msi_afterburner_connected: boolean;
  telemetry_source: string;
}

export interface AppSettings {
  theme: Theme;
  notch_style: NotchStyle;
  border_glow: BorderGlowStyle;
  neon_thickness?: number;
  neon_glow_intensity?: number;
  neon_animation?: NeonAnimation;
  neon_speed?: number;
  neon_primary_color?: string;
  neon_secondary_color?: string;
  font_family?: NotchFontFamily;
  font_size?: number;
  font_weight?: string;
  show_seconds?: boolean;
  show_battery_pct?: boolean;
  show_brand_badge?: boolean;
  show_equalizer?: boolean;
  ear_size?: number;
  monitor_index: number;
  notch_width: number;
  notch_height: number;
  border_radius: number;
  offset_y: number;
  fullscreen_autohide: boolean;
  global_shortcut: string;
  auto_collapse_ms: number;
  minimal_resource_mode: boolean;
}

export interface MonitorInfo {
  index: number;
  name: string;
  width: number;
  height: number;
  scale_factor: number;
  is_primary: boolean;
}

export interface PluginMetadata {
  id: string;
  name: string;
  description: string;
  version: string;
  author: string;
  enabled: boolean;
  category: string;
}

export interface LauncherItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  icon: string;
  shortcut?: string;
}

export interface WipeReport {
  success: boolean;
  clipboard_items_removed: number;
  notes_removed: number;
  checklist_items_removed: number;
  temp_files_removed: number;
  timestamp: number;
  message: string;
}

export interface UpdateManifest {
  version: string;
  release_date: string;
  download_url: string;
  sha256_hash: string;
  ed25519_signature: string;
  release_notes: string[];
  min_supported_os: string;
}

export interface UpdateCheckResult {
  update_available: boolean;
  current_version: string;
  latest_version: string;
  manifest: UpdateManifest | null;
  offline_mode: boolean;
  message: string;
}

export interface VerificationReport {
  is_valid: boolean;
  hash_match: boolean;
  signature_valid: boolean;
  calculated_hash: string;
  message: string;
}

export interface SingleSessionInfo {
  session_id: string;
  title: string;
  artist: string;
  album: string;
  is_playing: boolean;
  position_secs: number;
  duration_secs: number;
  source_app: string;
  volume?: number;
  can_play_pause: boolean;
  can_skip_next: boolean;
  can_skip_previous: boolean;
}

export interface MediaMultiState {
  active_session_id?: string | null;
  sessions: SingleSessionInfo[];
  title: string;
  artist: string;
  album: string;
  is_playing: boolean;
  position_secs: number;
  duration_secs: number;
  source_app: string;
  available_sources: string[];
}

// ---------------------------------------------------------------------------
// Battery Health Checker live telemetry bridge (named pipe -> app.emit)
// ---------------------------------------------------------------------------

export type BatteryPowerState =
  | 'charging'
  | 'discharging'
  | 'ac_bypass'
  | 'idle'
  | 'critical'
  | 'unknown'
  | 'no_battery';

export interface BatterySyncPayload {
  timestamp_ms: number;
  soc_percent: number | null;
  power_state: BatteryPowerState | string;
  wattage_w: number;
  voltage_v: number | null;
  health_percent: number | null;
  is_plugged_in: boolean;
}
