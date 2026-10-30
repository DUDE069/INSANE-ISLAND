use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClipboardItem {
    pub id: i64,
    pub content: String,
    pub content_type: String, // "text", "url", "code"
    pub is_pinned: bool,
    pub created_at: String,
}

pub struct ClipboardManager {
    conn: Mutex<Connection>,
}

impl ClipboardManager {
    pub fn new(conn: Connection) -> Result<Self> {
        conn.execute(
            "CREATE TABLE IF NOT EXISTS clipboard_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content TEXT NOT NULL,
                content_type TEXT NOT NULL,
                is_pinned INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )",
            [],
        )?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    /// Check if content contains sensitive data (passwords, JWTs, API keys)
    pub fn is_sensitive(text: &str) -> bool {
        let text_lower = text.to_lowercase();
        if text.starts_with("eyJ") && text.contains('.') {
            // Likely JWT
            return true;
        }
        if text.starts_with("ghp_") || text.starts_with("gho_") || text.starts_with("sk-") {
            // GitHub or OpenAI token
            return true;
        }
        if text.contains("-----BEGIN PRIVATE KEY-----") || text.contains("-----BEGIN RSA PRIVATE KEY-----") {
            return true;
        }
        if text_lower.contains("password=") || text_lower.contains("secret=") || text_lower.contains("api_key=") {
            return true;
        }
        false
    }

    pub fn add_entry(&self, content: &str) -> Result<Option<i64>> {
        let trimmed = content.trim();
        if trimmed.is_empty() || Self::is_sensitive(trimmed) {
            return Ok(None);
        }

        let content_type = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
            "url"
        } else if trimmed.contains("function ") || trimmed.contains("const ") || trimmed.contains("class ") || trimmed.contains("import ") {
            "code"
        } else {
            "text"
        };

        let conn = self.conn.lock().unwrap();
        // Avoid duplicate consecutive entry
        let mut check_stmt = conn.prepare("SELECT content FROM clipboard_history ORDER BY id DESC LIMIT 1")?;
        let last_entry: Result<String> = check_stmt.query_row([], |row| row.get(0));
        if let Ok(last) = last_entry {
            if last == trimmed {
                return Ok(None);
            }
        }

        conn.execute(
            "INSERT INTO clipboard_history (content, content_type, is_pinned) VALUES (?1, ?2, 0)",
            params![trimmed, content_type],
        )?;

        // Enforce max 200 non-pinned items
        conn.execute(
            "DELETE FROM clipboard_history WHERE is_pinned = 0 AND id NOT IN (
                SELECT id FROM clipboard_history WHERE is_pinned = 0 ORDER BY id DESC LIMIT 200
            )",
            [],
        )?;

        Ok(Some(conn.last_insert_rowid()))
    }

    pub fn get_entries(&self, search: Option<String>) -> Result<Vec<ClipboardItem>> {
        let conn = self.conn.lock().unwrap();
        let mut items = Vec::new();

        if let Some(query) = search {
            if !query.trim().is_empty() {
                let pattern = format!("%{}%", query.trim());
                let mut stmt = conn.prepare(
                    "SELECT id, content, content_type, is_pinned, created_at 
                     FROM clipboard_history 
                     WHERE content LIKE ?1 
                     ORDER BY is_pinned DESC, id DESC LIMIT 50",
                )?;
                let rows = stmt.query_map(params![pattern], |row| {
                    Ok(ClipboardItem {
                        id: row.get(0)?,
                        content: row.get(1)?,
                        content_type: row.get(2)?,
                        is_pinned: row.get::<_, i64>(3)? != 0,
                        created_at: row.get(4)?,
                    })
                })?;
                for item in rows {
                    items.push(item?);
                }
                return Ok(items);
            }
        }

        let mut stmt = conn.prepare(
            "SELECT id, content, content_type, is_pinned, created_at 
             FROM clipboard_history 
             ORDER BY is_pinned DESC, id DESC LIMIT 50",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(ClipboardItem {
                id: row.get(0)?,
                content: row.get(1)?,
                content_type: row.get(2)?,
                is_pinned: row.get::<_, i64>(3)? != 0,
                created_at: row.get(4)?,
            })
        })?;

        for item in rows {
            items.push(item?);
        }
        Ok(items)
    }

    pub fn toggle_pin(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE clipboard_history SET is_pinned = CASE WHEN is_pinned = 1 THEN 0 ELSE 1 END WHERE id = ?1",
            params![id],
        )?;
        Ok(())
    }

    pub fn delete_entry(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM clipboard_history WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn clear_all(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM clipboard_history WHERE is_pinned = 0", [])?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sensitive_data_detection() {
        assert!(ClipboardManager::is_sensitive("ghp_ABC1234567890abcdef"));
        assert!(ClipboardManager::is_sensitive("sk-proj-1234567890abcdef"));
        assert!(ClipboardManager::is_sensitive("-----BEGIN PRIVATE KEY-----"));
        assert!(ClipboardManager::is_sensitive("password=SuperSecret123!"));
        assert!(!ClipboardManager::is_sensitive("https://github.com/morluto/rea"));
        assert!(!ClipboardManager::is_sensitive("Hello world!"));
    }

    #[test]
    fn test_clipboard_operations() {
        let conn = Connection::open_in_memory().unwrap();
        let manager = ClipboardManager::new(conn).unwrap();

        let id1 = manager.add_entry("https://vayli.in").unwrap().unwrap();
        let _id2 = manager.add_entry("const x = 42;").unwrap().unwrap();

        let items = manager.get_entries(None).unwrap();
        assert_eq!(items.len(), 2);

        manager.toggle_pin(id1).unwrap();
        let items_pinned = manager.get_entries(None).unwrap();
        assert!(items_pinned[0].is_pinned);

        // Search test
        let search_res = manager.get_entries(Some("const".to_string())).unwrap();
        assert_eq!(search_res.len(), 1);
        assert_eq!(search_res[0].content, "const x = 42;");
    }
}
