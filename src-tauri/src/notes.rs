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

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuickNote {
    pub id: i64,
    pub title: String,
    pub content: String,
    pub is_pinned: bool,
    pub created_at: String,
    pub updated_at: String,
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

        conn.execute(
            "CREATE TABLE IF NOT EXISTS quick_notes_collection (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                is_pinned INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )",
            [],
        )?;

        // Ensure row 1 exists in quick_notes (for backward-compatibility scratchpad)
        conn.execute(
            "INSERT OR IGNORE INTO quick_notes (id, content) VALUES (1, '')",
            [],
        )?;

        // Seed initial welcoming note if collection is empty
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM quick_notes_collection", [], |r| r.get(0))
            .unwrap_or(0);
        if count == 0 {
            let _ = conn.execute(
                "INSERT INTO quick_notes_collection (title, content, is_pinned) VALUES (?1, ?2, 1)",
                params![
                    "Welcome to Quick Notes",
                    "Select any text anywhere in Windows and drag it towards the notch to automatically save it here as a Quick Note! You can copy, edit, or pin notes anytime."
                ],
            );
        }

        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    // --- Quick Notes Collection (Feature 3) ---

    pub fn get_notes_collection(&self) -> Result<Vec<QuickNote>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, title, content, is_pinned, created_at, updated_at 
             FROM quick_notes_collection 
             ORDER BY is_pinned DESC, id DESC",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(QuickNote {
                id: row.get(0)?,
                title: row.get(1)?,
                content: row.get(2)?,
                is_pinned: row.get::<_, i64>(3)? != 0,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })?;

        let mut items = Vec::new();
        for item in rows {
            items.push(item?);
        }
        Ok(items)
    }

    pub fn create_quick_note(&self, title: Option<String>, content: &str) -> Result<QuickNote> {
        let trimmed_content = content.trim();
        let determined_title = match title {
            Some(t) if !t.trim().is_empty() => t.trim().to_string(),
            _ => {
                // Auto-generate title from first line or snippet
                let first_line = trimmed_content.lines().next().unwrap_or("Untitled Note");
                if first_line.chars().count() > 40 {
                    format!("{}...", first_line.chars().take(40).collect::<String>())
                } else if first_line.is_empty() {
                    "Untitled Note".to_string()
                } else {
                    first_line.to_string()
                }
            }
        };

        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO quick_notes_collection (title, content, is_pinned) VALUES (?1, ?2, 0)",
            params![determined_title, trimmed_content],
        )?;

        let id = conn.last_insert_rowid();
        let mut stmt = conn.prepare(
            "SELECT id, title, content, is_pinned, created_at, updated_at FROM quick_notes_collection WHERE id = ?1",
        )?;
        let note = stmt.query_row(params![id], |row| {
            Ok(QuickNote {
                id: row.get(0)?,
                title: row.get(1)?,
                content: row.get(2)?,
                is_pinned: row.get::<_, i64>(3)? != 0,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })?;

        Ok(note)
    }

    pub fn update_quick_note(&self, id: i64, title: Option<String>, content: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        if let Some(t) = title {
            conn.execute(
                "UPDATE quick_notes_collection SET title = ?1, content = ?2, updated_at = CURRENT_TIMESTAMP WHERE id = ?3",
                params![t.trim(), content.trim(), id],
            )?;
        } else {
            conn.execute(
                "UPDATE quick_notes_collection SET content = ?1, updated_at = CURRENT_TIMESTAMP WHERE id = ?2",
                params![content.trim(), id],
            )?;
        }
        Ok(())
    }

    pub fn delete_quick_note(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM quick_notes_collection WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn toggle_pin_quick_note(&self, id: i64) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE quick_notes_collection SET is_pinned = CASE WHEN is_pinned = 1 THEN 0 ELSE 1 END WHERE id = ?1",
            params![id],
        )?;
        Ok(())
    }

    // --- Legacy Scratchpad & Checklist Methods (Preserved for compatibility) ---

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
