//! The test app's native core store. No browser import or arbitrary-path IPC.
//!
//! Keep this single-row snapshot format private to the test app. It is not the
//! browser archive format or the final desktop query schema. Each commit is an
//! atomic, revision-checked checkpoint of the four core tables.

use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
    time::Duration,
};
use tauri::State;

const APPLICATION_ID: i64 = 0x564F_5354; // "VOST", private test-store marker.
const SCHEMA_VERSION: i64 = 1;
const MAX_JSON_BYTES: usize = 16 * 1024 * 1024;
const MAX_REVISION: i64 = 9_007_199_254_740_991; // JavaScript's largest safe integer.
const MAX_TASKS: usize = 25_000;
const MAX_HABITS: usize = 10_000;
const MAX_COMPLETIONS: usize = 25_000;
const MAX_SETTINGS: usize = 2_048;
const MAX_NAME_BYTES: usize = 16_384;
const MAX_KEY_BYTES: usize = 256;

const SCHEMA: &str = "
CREATE TABLE dashboard_checkpoint (
    singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
    revision INTEGER NOT NULL CHECK (revision BETWEEN 0 AND 9007199254740991),
    payload TEXT,
    CHECK ((revision = 0 AND payload IS NULL) OR
        (revision > 0 AND payload IS NOT NULL AND length(CAST(payload AS BLOB)) <= 16777216))
) STRICT;
INSERT INTO dashboard_checkpoint(singleton, revision, payload) VALUES (1, 0, NULL);
";

/// Set only by trusted native startup, after resolving the test identifier's
/// directory or verifying an explicitly requested fixture-only directory.
pub struct StoragePath(pub PathBuf);

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DashboardSnapshot {
    version: u8,
    exported_at: String,
    tasks: Vec<NamedRecord>,
    settings: Vec<Setting>,
    habits: Vec<NamedRecord>,
    habit_completions: Vec<HabitCompletion>,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
struct NamedRecord {
    id: String,
    title: String,
    created_at: String,
    updated_at: String,
    // Optional and future fields must survive round-trips as originally supplied.
    #[serde(flatten)]
    extra: BTreeMap<String, Value>,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
struct Setting {
    key: String,
    value: Value,
    #[serde(flatten)]
    extra: BTreeMap<String, Value>,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
struct HabitCompletion {
    id: String,
    habit_id: String,
    date: String,
    completed_at: String,
    #[serde(flatten)]
    extra: BTreeMap<String, Value>,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct Envelope {
    revision: u64,
    snapshot: Option<DashboardSnapshot>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct StorageError {
    code: &'static str,
    message: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    current_revision: Option<u64>,
}

type StorageResult<T> = Result<T, StorageError>;

impl StorageError {
    fn invalid(message: &'static str) -> Self {
        Self {
            code: "invalid_snapshot",
            message,
            current_revision: None,
        }
    }

    fn unavailable() -> Self {
        Self {
            code: "unavailable",
            message: "The test dashboard could not access its SQLite checkpoint.",
            current_revision: None,
        }
    }

    fn unsupported() -> Self {
        Self {
            code: "unsupported_store",
            message: "This file is not a supported vOS test store. It was not changed.",
            current_revision: None,
        }
    }

    fn corrupt() -> Self {
        Self {
            code: "corrupt",
            message: "The saved test checkpoint could not be verified. It was not replaced.",
            current_revision: None,
        }
    }

    fn conflict(current_revision: u64) -> Self {
        Self {
            code: "conflict",
            message: "A newer checkpoint exists. Reload before saving again.",
            current_revision: Some(current_revision),
        }
    }
}

impl From<rusqlite::Error> for StorageError {
    fn from(_: rusqlite::Error) -> Self {
        // Native implementation errors may contain a local filesystem path.
        // Keep the IPC error stable and omit paths, raw queries and user content.
        Self::unavailable()
    }
}

fn require(condition: bool, reason: &'static str) -> StorageResult<()> {
    if condition {
        Ok(())
    } else {
        Err(StorageError::invalid(reason))
    }
}

fn nonempty(value: &str, limit: usize) -> bool {
    value.len() <= limit && !value.trim().is_empty()
}

fn id(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.len() == 36
        && bytes.iter().enumerate().all(|(i, b)| match i {
            8 | 13 | 18 | 23 => *b == b'-',
            _ => b.is_ascii_hexdigit(),
        })
}

fn digits(value: &[u8]) -> Option<u32> {
    let mut number = 0u32;
    for b in value {
        if !b.is_ascii_digit() {
            return None;
        }
        number = number.checked_mul(10)?.checked_add(u32::from(*b - b'0'))?;
    }
    (!value.is_empty()).then_some(number)
}

fn day(value: &[u8]) -> bool {
    if value.len() != 10 || value[4] != b'-' || value[7] != b'-' {
        return false;
    }
    let (Some(year), Some(month), Some(day)) = (
        digits(&value[..4]),
        digits(&value[5..7]),
        digits(&value[8..10]),
    ) else {
        return false;
    };
    if year == 0 {
        return false;
    }
    let maximum = match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
        2 => 28,
        _ => 0,
    };
    day > 0 && day <= maximum
}

fn timestamp(value: &str) -> bool {
    let b = value.as_bytes();
    if !(20..=80).contains(&b.len())
        || b[10] != b'T'
        || b[13] != b':'
        || b[16] != b':'
        || !day(&b[..10])
        || !digits(&b[11..13]).is_some_and(|v| v < 24)
        || !digits(&b[14..16]).is_some_and(|v| v < 60)
        || !digits(&b[17..19]).is_some_and(|v| v < 60)
    {
        return false;
    }
    let mut i = 19;
    if b[i] == b'.' {
        i += 1;
        let first = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        if i == first {
            return false;
        }
    }
    let offset = &b[i..];
    offset == b"Z"
        || (offset.len() == 6
            && matches!(offset[0], b'+' | b'-')
            && offset[3] == b':'
            && digits(&offset[1..3]).is_some_and(|v| v < 24)
            && digits(&offset[4..6]).is_some_and(|v| v < 60))
}

fn optional_time(record: &NamedRecord, key: &str) -> bool {
    record
        .extra
        .get(key)
        .is_none_or(|v| v.as_str().is_some_and(timestamp))
}

fn named(records: &[NamedRecord]) -> StorageResult<HashSet<&str>> {
    let mut seen = HashSet::with_capacity(records.len());
    for record in records {
        require(
            id(&record.id) && seen.insert(record.id.as_str()),
            "A task or habit has an invalid or duplicate ID.",
        )?;
        require(
            nonempty(&record.title, MAX_NAME_BYTES)
                && timestamp(&record.created_at)
                && timestamp(&record.updated_at),
            "A task or habit has invalid text or timestamps.",
        )?;
    }
    Ok(seen)
}

fn setting_map(settings: &[Setting]) -> StorageResult<HashMap<&str, &Value>> {
    let mut result = HashMap::with_capacity(settings.len());
    for setting in settings {
        require(
            nonempty(&setting.key, MAX_KEY_BYTES)
                && result.insert(setting.key.as_str(), &setting.value).is_none(),
            "A setting has an invalid or duplicate key.",
        )?;
    }
    Ok(result)
}

fn work_areas<'a>(
    settings: &HashMap<&'a str, &'a Value>,
) -> StorageResult<HashMap<&'a str, HashSet<&'a str>>> {
    let Some(&value) = settings.get("areas") else {
        return Ok(HashMap::from([("all", HashSet::new()), ("unassigned", HashSet::new())]));
    };
    let rows = value
        .as_array()
        .filter(|rows| (2..=2_048).contains(&rows.len()))
        .ok_or_else(|| StorageError::invalid("Work areas must be a bounded array."))?;
    require(
        rows[0].get("id").and_then(Value::as_str) == Some("all")
            && rows[1].get("id").and_then(Value::as_str) == Some("unassigned"),
        "Required built-in work areas are missing.",
    )?;
    let mut result = HashMap::with_capacity(rows.len());
    for row in rows {
        let key = row
            .get("id")
            .and_then(Value::as_str)
            .filter(|s| nonempty(s, MAX_KEY_BYTES))
            .ok_or_else(|| StorageError::invalid("Work area ID is invalid."))?;
        require(
            row.get("name").and_then(Value::as_str).is_some_and(|s| nonempty(s, MAX_NAME_BYTES)),
            "Work area name is invalid.",
        )?;
        let stages = row
            .get("stages")
            .and_then(Value::as_array)
            .filter(|stages| stages.len() <= 2_048)
            .ok_or_else(|| StorageError::invalid("Work area stages must be a bounded array."))?;
        let mut names = HashSet::with_capacity(stages.len());
        for stage in stages {
            let stage_id = stage
                .get("id")
                .and_then(Value::as_str)
                .filter(|s| nonempty(s, MAX_KEY_BYTES) && !matches!(*s, "open" | "done"))
                .ok_or_else(|| StorageError::invalid("Work area stage ID is invalid."))?;
            require(
                names.insert(stage_id)
                    && stage.get("name").and_then(Value::as_str).is_some_and(|s| nonempty(s, MAX_NAME_BYTES)),
                "A work area stage has invalid text or a duplicate ID.",
            )?;
        }
        require(result.insert(key, names).is_none(), "Duplicate work area ID.")?;
    }
    Ok(result)
}

fn custom_fields<'a>(
    settings: &HashMap<&'a str, &'a Value>,
) -> StorageResult<HashSet<&'a str>> {
    let mut ids = HashSet::new();
    if let Some(&value) = settings.get("fields") {
        let rows = value
            .as_array()
            .filter(|rows| rows.len() <= 2_048)
            .ok_or_else(|| StorageError::invalid("Custom fields must be a bounded array."))?;
        for row in rows {
            let field = row
                .get("id")
                .and_then(Value::as_str)
                .filter(|s| id(s))
                .ok_or_else(|| StorageError::invalid("Custom field ID is invalid."))?;
            require(ids.insert(field), "Duplicate custom field ID.")?;
        }
    }
    Ok(ids)
}

fn task_fields(
    task: &NamedRecord,
    areas: &HashMap<&str, HashSet<&str>>,
    fields: &HashSet<&str>,
) -> StorageResult<()> {
    require(
        optional_time(task, "dueAt") && optional_time(task, "completedAt"),
        "A task deadline or completion time is not a valid timestamp.",
    )?;
    let area = match task.extra.get("areaId") {
        None | Some(Value::Null) => "unassigned",
        Some(Value::String(id)) => id.as_str(),
        _ => return Err(StorageError::invalid("A task has an invalid area reference.")),
    };
    let stages = areas
        .get(area)
        .filter(|_| area != "all")
        .ok_or_else(|| StorageError::invalid("A task references a missing work area."))?;
    match task.extra.get("stageId") {
        None | Some(Value::Null) => {}
        Some(Value::String(stage)) if stages.contains(stage.as_str()) => {}
        _ => return Err(StorageError::invalid("A task references a missing stage in its area.")),
    }
    if let Some(value) = task.extra.get("custom") {
        let values = value
            .as_object()
            .ok_or_else(|| StorageError::invalid("Task custom fields must be an object."))?;
        for (key, value) in values {
            require(
                fields.contains(key.as_str())
                    && value.as_array().is_some_and(|v| v.iter().all(Value::is_string)),
                "A task has a missing custom field or invalid field value.",
            )?;
        }
    }
    if let Some(value) = task.extra.get("steps") {
        let steps = value
            .as_array()
            .filter(|s| s.len() <= 10_000)
            .ok_or_else(|| StorageError::invalid("Task steps must be a bounded array."))?;
        let mut ids = HashSet::with_capacity(steps.len());
        for step in steps {
            require(
                step.get("id").and_then(Value::as_str).is_some_and(|s| id(s) && ids.insert(s))
                    && step.get("title").and_then(Value::as_str).is_some_and(|s| nonempty(s, MAX_NAME_BYTES))
                    && step.get("done").is_some_and(Value::is_boolean),
                "A task step is invalid or duplicated.",
            )?;
        }
    }
    require(
        task.extra.get("priority").is_none_or(|v| matches!(v.as_str(), Some("Low" | "Normal" | "High")))
            && task.extra.get("minutes").is_none_or(|v| {
                v.as_u64().is_some_and(|v| (1..=MAX_REVISION as u64).contains(&v))
            })
            && task.extra.get("notes").is_none_or(Value::is_string)
            && task.extra.get("pinned").is_none_or(Value::is_boolean)
            && task.extra.get("tags").is_none_or(|v| {
                v.as_array().is_some_and(|tags| tags.iter().all(|t| t.as_str().is_some_and(|s| nonempty(s, MAX_NAME_BYTES))))
            }),
        "A task has an invalid priority, estimate, note, pin or tag.",
    )
}

fn validate(snapshot: &DashboardSnapshot) -> StorageResult<()> {
    require(
        snapshot.version == 1 && timestamp(&snapshot.exported_at),
        "The checkpoint version or export timestamp is invalid.",
    )?;
    require(
        snapshot.tasks.len() <= MAX_TASKS
            && snapshot.habits.len() <= MAX_HABITS
            && snapshot.habit_completions.len() <= MAX_COMPLETIONS
            && snapshot.settings.len() <= MAX_SETTINGS,
        "The core dashboard exceeds the test store's record limit.",
    )?;
    named(&snapshot.tasks)?;
    let habits = named(&snapshot.habits)?;
    let settings = setting_map(&snapshot.settings)?;
    let areas = work_areas(&settings)?;
    let fields = custom_fields(&settings)?;
    for task in &snapshot.tasks {
        task_fields(task, &areas, &fields)?;
    }
    for habit in &snapshot.habits {
        require(optional_time(habit, "archivedAt"), "A habit archive timestamp is invalid.")?;
    }
    let mut check_ids = HashSet::new();
    let mut checked_days = HashSet::new();
    for completed in &snapshot.habit_completions {
        require(
            id(&completed.id) && check_ids.insert(completed.id.as_str())
                && habits.contains(completed.habit_id.as_str())
                && day(completed.date.as_bytes())
                && timestamp(&completed.completed_at)
                && checked_days.insert((completed.habit_id.as_str(), completed.date.as_str())),
            "A habit check is invalid, duplicated or references a missing habit.",
        )?;
    }
    Ok(())
}

struct BoundedJson(Vec<u8>);

impl Write for BoundedJson {
    fn write(&mut self, next: &[u8]) -> io::Result<usize> {
        if next.len() > MAX_JSON_BYTES.saturating_sub(self.0.len()) {
            return Err(io::Error::other("Test checkpoint exceeds its byte limit."));
        }
        self.0.extend_from_slice(next);
        Ok(next.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

fn encode(snapshot: &DashboardSnapshot) -> StorageResult<String> {
    let mut out = BoundedJson(Vec::new());
    serde_json::to_writer(&mut out, snapshot)
        .map_err(|_| StorageError::invalid("The core checkpoint exceeds the 16 MiB limit or is invalid JSON."))?;
    String::from_utf8(out.0).map_err(|_| StorageError::invalid("The core checkpoint is not valid UTF-8."))
}

fn identity(db: &Connection) -> rusqlite::Result<(i64, i64)> {
    // One read snapshot cannot observe the two header values from different transactions.
    db.query_row(
        "SELECT a.application_id, v.user_version FROM pragma_application_id AS a, pragma_user_version AS v",
        [],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )
}

fn empty_schema(db: &Connection) -> rusqlite::Result<bool> {
    db.query_row(
        "SELECT NOT EXISTS(SELECT 1 FROM sqlite_master)",
        [],
        |row| row.get(0),
    )
}

fn open_at(path: &Path) -> StorageResult<Connection> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|_| StorageError::unavailable())?;
    }
    let mut db = Connection::open(path)?;
    db.busy_timeout(Duration::from_secs(5))?;
    let initial = identity(&db)?;
    if initial != (APPLICATION_ID, SCHEMA_VERSION) && initial != (0, 0) {
        return Err(StorageError::unsupported());
    }
    // FULL is connection-local and does not switch journal modes or adopt a foreign DB.
    db.pragma_update(None, "synchronous", "FULL")?;
    if initial == (0, 0) {
        let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
        // Two first launches can open the same empty file before either has initialized it.
        match identity(&tx)? {
            (APPLICATION_ID, SCHEMA_VERSION) => {}
            (0, 0) if empty_schema(&tx)? => {
                tx.execute_batch(SCHEMA)?;
                tx.pragma_update(None, "application_id", APPLICATION_ID)?;
                tx.pragma_update(None, "user_version", SCHEMA_VERSION)?;
            }
            _ => return Err(StorageError::unsupported()),
        }
        tx.commit()?;
    }
    Ok(db)
}

fn read_checkpoint(db: &Connection) -> StorageResult<Envelope> {
    let stored: Option<(i64, bool, Option<String>)> = db.query_row(
        "SELECT revision, payload IS NULL, CASE WHEN length(CAST(payload AS BLOB)) <= ?1 THEN payload END
         FROM dashboard_checkpoint WHERE singleton = 1",
        [MAX_JSON_BYTES as i64],
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    ).optional()?;
    let (revision, empty, payload) = stored.ok_or_else(StorageError::corrupt)?;
    if revision == 0 && empty {
        return Ok(Envelope { revision: 0, snapshot: None });
    }
    if !(1..=MAX_REVISION).contains(&revision) {
        return Err(StorageError::corrupt());
    }
    let snapshot = serde_json::from_str::<DashboardSnapshot>(
        &payload.ok_or_else(StorageError::corrupt)?,
    ).map_err(|_| StorageError::corrupt())?;
    validate(&snapshot).map_err(|_| StorageError::corrupt())?;
    Ok(Envelope { revision: revision as u64, snapshot: Some(snapshot) })
}

fn load_at(path: &Path) -> StorageResult<Envelope> {
    read_checkpoint(&open_at(path)?)
}

fn save_at(path: &Path, expected_revision: u64, snapshot: DashboardSnapshot) -> StorageResult<Envelope> {
    require(expected_revision <= MAX_REVISION as u64, "The expected revision is not a safe integer.")?;
    validate(&snapshot)?;
    let payload = encode(&snapshot)?;
    let mut db = open_at(path)?;
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let current = read_checkpoint(&tx)?.revision;
    if current != expected_revision {
        return Err(StorageError::conflict(current));
    }
    if current >= MAX_REVISION as u64 {
        return Err(StorageError::invalid("The test store has no safe revision numbers left."));
    }
    let next = current + 1;
    let committed_row = tx.execute(
        "UPDATE dashboard_checkpoint SET revision = ?1, payload = ?2 WHERE singleton = 1 AND revision = ?3",
        params![next as i64, payload, current as i64],
    )?;
    if committed_row != 1 {
        return Err(StorageError::corrupt());
    }
    tx.commit()?;
    // Do not acknowledge a checkpoint until SQLite has committed it.
    Ok(Envelope { revision: next, snapshot: Some(snapshot) })
}

#[tauri::command]
pub async fn load_dashboard(state: State<'_, StoragePath>) -> StorageResult<Envelope> {
    let path = state.inner().0.clone();
    tauri::async_runtime::spawn_blocking(move || load_at(&path))
        .await
        .map_err(|_| StorageError::unavailable())?
}

#[tauri::command(rename_all = "camelCase")]
pub async fn save_dashboard(
    state: State<'_, StoragePath>,
    expected_revision: u64,
    snapshot: DashboardSnapshot,
) -> StorageResult<Envelope> {
    let path = state.inner().0.clone();
    tauri::async_runtime::spawn_blocking(move || save_at(&path, expected_revision, snapshot))
        .await
        .map_err(|_| StorageError::unavailable())?
}

#[cfg(test)]
#[path = "storage_tests.rs"]
mod tests;
