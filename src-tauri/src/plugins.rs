use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::RwLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PluginMetadata {
    pub id: String,
    pub name: String,
    pub description: String,
    pub version: String,
    pub author: String,
    pub enabled: bool,
    pub category: String, // "system", "utility", "media", "ai", "connectivity"
}

pub trait NotchPlugin: Send + Sync {
    fn metadata(&self) -> PluginMetadata;
    fn on_init(&self) -> Result<(), String> {
        Ok(())
    }
    fn on_tick(&self) -> Option<serde_json::Value> {
        None
    }
    fn on_action(&self, _action: &str, _payload: serde_json::Value) -> Result<serde_json::Value, String> {
        Ok(serde_json::json!({ "status": "ok" }))
    }
}

pub struct PluginHost {
    plugins: RwLock<HashMap<String, Box<dyn NotchPlugin>>>,
}

impl PluginHost {
    pub fn new() -> Self {
        Self {
            plugins: RwLock::new(HashMap::new()),
        }
    }

    pub fn register(&self, plugin: Box<dyn NotchPlugin>) {
        let meta = plugin.metadata();
        let _ = plugin.on_init();
        let mut map = self.plugins.write().unwrap();
        map.insert(meta.id.clone(), plugin);
    }

    pub fn list_plugins(&self) -> Vec<PluginMetadata> {
        let map = self.plugins.read().unwrap();
        map.values().map(|p| p.metadata()).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct DummyPlugin;
    impl NotchPlugin for DummyPlugin {
        fn metadata(&self) -> PluginMetadata {
            PluginMetadata {
                id: "test.dummy".to_string(),
                name: "Dummy Plugin".to_string(),
                description: "Test description".to_string(),
                version: "1.0.0".to_string(),
                author: "Tester".to_string(),
                enabled: true,
                category: "utility".to_string(),
            }
        }
    }

    #[test]
    fn test_plugin_registration() {
        let host = PluginHost::new();
        host.register(Box::new(DummyPlugin));

        let list = host.list_plugins();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].id, "test.dummy");
        assert_eq!(list[0].name, "Dummy Plugin");
    }
}
