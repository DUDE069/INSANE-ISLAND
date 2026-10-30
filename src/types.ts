export type Theme = 'oled' | 'acrylic' | 'light' | 'midnight';

export type IslandState = 'idle' | 'status' | 'expanded';

export type TabType = 'home' | 'launcher' | 'system' | 'utilities' | 'media' | 'notes' | 'ai' | 'connect' | 'settings';

export interface AppSettings {
  theme: Theme;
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
