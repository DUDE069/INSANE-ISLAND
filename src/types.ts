export type Theme = 'oled' | 'acrylic' | 'light' | 'midnight';

export type IslandState = 'idle' | 'status' | 'expanded';

export type TabType = 'home' | 'system' | 'utilities' | 'media' | 'notes' | 'ai' | 'connect' | 'settings';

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
