use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub theme: String,             // "oled", "acrylic", "light", "midnight"
    #[serde(default = "default_notch_style")]
    pub notch_style: String,       // "bezel", "floating"
    #[serde(default = "default_border_glow")]
    pub border_glow: String,       // "rainbow", "cyan_purple", "emerald", "sunset", "electric_blue", "white", "off"
    #[serde(default = "default_neon_thickness")]
    pub neon_thickness: f32,       // default 1.8
    #[serde(default = "default_neon_glow_intensity")]
    pub neon_glow_intensity: f32,  // default 3.0
    #[serde(default = "default_neon_animation")]
    pub neon_animation: String,    // "orbit", "pulse", "wave", "chroma", "strobe", "static"
    #[serde(default = "default_neon_speed")]
    pub neon_speed: f32,           // default 3.5 seconds
    #[serde(default = "default_neon_primary_color")]
    pub neon_primary_color: String,
    #[serde(default = "default_neon_secondary_color")]
    pub neon_secondary_color: String,
    #[serde(default = "default_font_family")]
    pub font_family: String,       // "system", "mono", "orbitron", "inter", "serif"
    #[serde(default = "default_font_size")]
    pub font_size: u32,            // default 11
    #[serde(default = "default_font_weight")]
    pub font_weight: String,       // "normal", "600", "bold"
    #[serde(default = "default_false")]
    pub show_seconds: bool,        // default false
    #[serde(default = "default_true")]
    pub show_battery_pct: bool,    // default true
    #[serde(default = "default_true")]
    pub show_brand_badge: bool,    // default true
    #[serde(default = "default_true")]
    pub show_equalizer: bool,      // default true
    #[serde(default = "default_ear_size")]
    pub ear_size: u32,             // default 12
    pub monitor_index: usize,      // 0 for primary, 1..n for secondary
    pub notch_width: u32,          // default 220
    pub notch_height: u32,         // default 32
    pub border_radius: u32,        // default 18
    pub offset_y: i32,             // default 0
    pub fullscreen_autohide: bool, // default true
    pub global_shortcut: String,   // default "Ctrl+Shift+Space"
    pub auto_collapse_ms: u32,     // default 100
    pub minimal_resource_mode: bool, // default false
}

fn default_notch_style() -> String {
    "bezel".to_string()
}

fn default_border_glow() -> String {
    "cyan_purple".to_string()
}

fn default_neon_thickness() -> f32 {
    1.8
}

fn default_neon_glow_intensity() -> f32 {
    3.0
}

fn default_neon_animation() -> String {
    "orbit".to_string()
}

fn default_neon_speed() -> f32 {
    3.5
}

fn default_neon_primary_color() -> String {
    "#00f0ff".to_string()
}

fn default_neon_secondary_color() -> String {
    "#ff007f".to_string()
}

fn default_font_family() -> String {
    "mono".to_string()
}

fn default_font_size() -> u32 {
    11
}

fn default_font_weight() -> String {
    "600".to_string()
}

fn default_false() -> bool {
    false
}

fn default_true() -> bool {
    true
}

fn default_ear_size() -> u32 {
    12
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: "oled".to_string(),
            notch_style: "bezel".to_string(),
            border_glow: "cyan_purple".to_string(),
            neon_thickness: 1.8,
            neon_glow_intensity: 3.0,
            neon_animation: "orbit".to_string(),
            neon_speed: 3.5,
            neon_primary_color: "#00f0ff".to_string(),
            neon_secondary_color: "#ff007f".to_string(),
            font_family: "mono".to_string(),
            font_size: 11,
            font_weight: "600".to_string(),
            show_seconds: false,
            show_battery_pct: true,
            show_brand_badge: true,
            show_equalizer: true,
            ear_size: 12,
            monitor_index: 0,
            notch_width: 220,
            notch_height: 32,
            border_radius: 16,
            offset_y: 0,
            fullscreen_autohide: false,
            global_shortcut: "Ctrl+Shift+Space".to_string(),
            auto_collapse_ms: 100,
            minimal_resource_mode: false,
        }
    }
}

pub struct SettingsManager {
    conn: Mutex<Connection>,
    cached: std::sync::RwLock<AppSettings>,
}

impl SettingsManager {
    pub fn new(db_path: PathBuf) -> Result<Self> {
        let conn = Connection::open(db_path)?;
        conn.execute(
            "CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY,
                json_data TEXT NOT NULL
            )",
            [],
        )?;

        let mut initial_settings = AppSettings::default();
        {
            let stmt = conn
                .prepare("SELECT json_data FROM settings WHERE id = 1")
                .ok();

            if let Some(mut stmt) = stmt {
                let res: Result<String> = stmt.query_row([], |row| row.get(0));
                if let Ok(json_str) = res {
                    if let Ok(s) = serde_json::from_str(&json_str) {
                        initial_settings = s;
                    }
                }
            }
        }

        Ok(Self {
            conn: Mutex::new(conn),
            cached: std::sync::RwLock::new(initial_settings),
        })
    }

    pub fn load_settings(&self) -> AppSettings {
        self.cached.read().map(|c| c.clone()).unwrap_or_default()
    }

    pub fn save_settings(&self, settings: &AppSettings) -> Result<()> {
        let json_str = serde_json::to_string(settings).unwrap_or_default();
        {
            let conn = self.conn.lock().unwrap();
            conn.execute(
                "INSERT INTO settings (id, json_data) VALUES (1, ?1)
                 ON CONFLICT(id) DO UPDATE SET json_data = excluded.json_data",
                params![json_str],
            )?;
        }
        if let Ok(mut c) = self.cached.write() {
            *c = settings.clone();
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_default_settings() {
        let settings = AppSettings::default();
        assert_eq!(settings.theme, "oled");
        assert_eq!(settings.notch_width, 220);
        assert_eq!(settings.notch_height, 32);
        assert_eq!(settings.border_radius, 16);
        assert_eq!(settings.fullscreen_autohide, false);
    }

    #[test]
    fn test_settings_persistence() {
        let temp_dir = std::env::temp_dir().join(format!(
            "rea_test_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let _ = std::fs::create_dir_all(&temp_dir);
        let db_path = temp_dir.join("test_settings.db");

        let manager = SettingsManager::new(db_path).expect("Failed to create settings manager");
        let mut custom = AppSettings::default();
        custom.theme = "acrylic".to_string();
        custom.notch_width = 240;
        custom.offset_y = 12;

        manager.save_settings(&custom).expect("Failed to save settings");
        let loaded = manager.load_settings();

        assert_eq!(loaded.theme, "acrylic");
        assert_eq!(loaded.notch_width, 240);
        assert_eq!(loaded.offset_y, 12);

        let _ = std::fs::remove_dir_all(temp_dir);
    }
}
