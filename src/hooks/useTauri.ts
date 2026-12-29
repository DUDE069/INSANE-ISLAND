import { useState, useEffect, useCallback } from 'react';
import { AppSettings, MonitorInfo, PluginMetadata } from '../types';
import { tauriInvoke } from '../services/consoleLog';

// Safely access Tauri API if running in Tauri webview
const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function useTauri() {
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'oled',
    notch_style: 'bezel',
    border_glow: 'cyan_purple',
    monitor_index: 0,
    notch_width: 220,
    notch_height: 32,
    border_radius: 16,
    offset_y: 0,
    fullscreen_autohide: false,
    global_shortcut: 'Ctrl+Shift+Space',
    auto_collapse_ms: 100,
    minimal_resource_mode: false,
  });

  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [plugins, setPlugins] = useState<PluginMetadata[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Invoke Tauri commands safely
  const invokeTauri = useCallback(async <T>(cmd: string, args: Record<string, unknown> = {}): Promise<T | null> => {
    if (!isTauri) return null;
    try {
      return await tauriInvoke<T>(cmd, args);
    } catch (err) {
      console.warn(`[Tauri] Command '${cmd}' failed:`, err);
      return null;
    }
  }, []);

  // Set ignore cursor events (click-through when idle)
  const setIgnoreCursorEvents = useCallback(async (ignore: boolean) => {
    if (isTauri) {
      await invokeTauri('set_ignore_cursor_events', { ignore });
    }
  }, [invokeTauri]);

  // Save settings
  const updateSettings = useCallback(async (newSettings: Partial<AppSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    if (isTauri) {
      await invokeTauri('save_settings', { settings: updated });
    } else {
      localStorage.setItem('rea_settings', JSON.stringify(updated));
    }
  }, [settings, invokeTauri]);

  // Load initial settings and monitors
  useEffect(() => {
    async function init() {
      if (isTauri) {
        const loadedSettings = await invokeTauri<AppSettings>('get_settings');
        if (loadedSettings) setSettings(loadedSettings);

        const loadedMonitors = await invokeTauri<MonitorInfo[]>('get_monitors');
        if (loadedMonitors) setMonitors(loadedMonitors);

        const loadedPlugins = await invokeTauri<PluginMetadata[]>('list_plugins');
        if (loadedPlugins) setPlugins(loadedPlugins);

        // Listen for fullscreen events from Rust
        try {
          const { listen } = await import('@tauri-apps/api/event');
          listen<boolean>('fullscreen-changed', (event) => {
            setIsFullscreen(event.payload);
          }).catch((err) => {
            console.warn('fullscreen listen rejected:', err);
          });
        } catch (e) {
          console.warn('Failed to register fullscreen listener:', e);
        }
      } else {
        const cached = localStorage.getItem('rea_settings');
        if (cached) {
          try {
            setSettings(JSON.parse(cached));
          } catch {}
        }
        setMonitors([
          { index: 0, name: 'Primary Display (1920x1080)', width: 1920, height: 1080, scale_factor: 1, is_primary: true }
        ]);
      }
    }
    init();
  }, [invokeTauri]);

  // When in fullscreen autohide mode, ensure OS clicks pass straight through to the underlying game/video
  useEffect(() => {
    if (isFullscreen && settings.fullscreen_autohide) {
      setIgnoreCursorEvents(true);
    } else {
      setIgnoreCursorEvents(false);
    }
  }, [isFullscreen, settings.fullscreen_autohide, setIgnoreCursorEvents]);

  return {
    isTauri,
    settings,
    updateSettings,
    monitors,
    plugins,
    isFullscreen,
    setIgnoreCursorEvents,
    invokeTauri,
  };
}
