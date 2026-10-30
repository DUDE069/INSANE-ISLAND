use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChecklistItem {
    pub id: i64,
    pub text: String,
    pub is_completed: bool,
    pub created_at: String,
}

pub struct NotesManager {
    conn: Mutex<Connection>,
}

impl NotesManager {
    pub fn new(conn: Connection) -> Result<Self> {
        conn.execute(
            "CREATE TABLE IF NOT EXISTS quick_notes (
                id INTEGER PRIMARY KEY,
                content TEXT NOT NULL DEFAULT '',
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )",
            [],
        )?;

        conn.execute(
            "CREATE TABLE IF NOT EXISTS checklist_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                is_completed INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )",
            [],
        )?;

        // Ensure row 1 exists in quick_notes
        conn.execute(
            "INSERT OR IGNORE INTO quick_notes (id, content) VALUES (1, '')",
            [],
        )?;

        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    pub fn get_notes(&self) -> Result<String> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT content FROM quick_notes WHERE id = 1")?;
        let content: Result<String> = stmt.query_row([], |row| row.get(0));
        Ok(content.unwrap_or_default())
    }

    pub fn save_notes(&self, content: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE quick_notes SET content = ?1, updated_at = CURRENT_TIMESTAMP WHERE id = 1",
            params![content],
        )?;
        Ok(())
    }

    pub fn get_checklist(&self) -> Result<Vec<ChecklistItem>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, text, is_completed, created_at FROM checklist_items ORDER BY is_completed ASC, id DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(ChecklistItem {
                id: row.get(0)?,
                text: row.get(1)?,
                is_completed: row.get::<_, i64>(2)? != 0,
                created_at: row.get(3)?,
            })
        })?;

        let mut items = Vec::new();
        for item in rows {
            items.push(item?);
        }
        Ok(items)
    }

    pub fn add_checklist_item(&self, text: &str) -> Result<i64> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO checklist_items (text, is_completed) VALUES (?1, 0)",
            params![text.trim()],
        )?;
        Ok(conn.last_insert_rowid())
    }

    pub fn toggle_checklist_item(&self, id: i64, is_completed: bool) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE checklist_items SET is_completed = ?1 WHERE id = ?2",
            params![if is_completed { 1 } else { 0 }, id],
        )?;
        Ok(())
    }

    pub fn delete_checklist_item(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM checklist_items WHERE id = ?1", params![id])?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_notes_and_checklist() {
        let conn = Connection::open_in_memory().unwrap();
        let mgr = NotesManager::new(conn).unwrap();

        mgr.save_notes("Remember to buy groceries").unwrap();
        assert_eq!(mgr.get_notes().unwrap(), "Remember to buy groceries");

        let id = mgr.add_checklist_item("Finish Phase 2").unwrap();
        let list = mgr.get_checklist().unwrap();
        assert_eq!(list.len(), 1);
        assert!(!list[0].is_completed);

        mgr.toggle_checklist_item(id, true).unwrap();
        let updated = mgr.get_checklist().unwrap();
        assert!(updated[0].is_completed);
    }
}
