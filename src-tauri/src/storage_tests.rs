use super::*;
use serde_json::json;
use std::{
    sync::{atomic::{AtomicU64, Ordering}, Arc, Barrier},
    thread,
    time::{SystemTime, UNIX_EPOCH},
};

static NEXT: AtomicU64 = AtomicU64::new(0);

struct Fixture {
    dir: PathBuf,
    path: PathBuf,
}

impl Fixture {
    fn new() -> Self {
        let nonce = NEXT.fetch_add(1, Ordering::Relaxed);
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("vos-native-fixture-{}-{now}-{nonce}", std::process::id()));
        // Only this freshly created test-owned directory may hold a fixture.
        fs::create_dir(&dir).unwrap();
        let path = dir.join("fictional-dashboard.sqlite3");
        Self { dir, path }
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        // Never recurse; remove only the known temporary test files and empty folder.
        for leaf in [
            "fictional-dashboard.sqlite3",
            "fictional-dashboard.sqlite3-journal",
            "fictional-dashboard.sqlite3-wal",
            "fictional-dashboard.sqlite3-shm",
        ] {
            let _ = fs::remove_file(self.dir.join(leaf));
        }
        let _ = fs::remove_dir(&self.dir);
    }
}

fn fixture(title: &str) -> DashboardSnapshot {
    serde_json::from_value(json!({
        "version": 1,
        "exportedAt": "2026-12-18T00:01:02.003Z",
        "tasks": [{
            "id": "01234567-abcd-0000-0000-000000000001",
            "title": title,
            "createdAt": "2026-11-01T01:30:42.987-05:00",
            "updatedAt": "2026-12-18T00:01:02.003Z",
            "dueAt": "2026-11-01T01:30:42.987001-05:00",
            "areaId": "design",
            "stageId": "review",
            "notes": "",
            "steps": [{"id": "01234567-abcd-0000-0000-000000000002", "title": "Check contrast", "done": false}],
            "custom": {"01234567-abcd-0000-0000-000000000003": ["Blue", "Pale"]},
            "futureObject": {"value": null}
        }],
        "settings": [
            {"key":"areas","value":[
                {"id":"all","name":"All tasks","stages":[],"charts":[]},
                {"id":"unassigned","name":"Unassigned","stages":[],"charts":[]},
                {"id":"design","name":"Design","stages":[{"id":"review","name":"Review"}],"charts":[]}
            ]},
            {"key":"fields","value":[{"id":"01234567-abcd-0000-0000-000000000003","name":"Tint","kind":"Dropdown","visible":true,"choices":["Blue","Pale"]}]},
            {"key":"lastSandboxPreference","value":{"labels":["A", "B"], "payload":null}}
        ],
        "habits": [{
            "id": "01234567-abcd-0000-0000-000000000004", "title": "Stretch",
            "createdAt":"2026-12-18T00:01:02.003Z", "updatedAt":"2026-12-18T00:01:02.003Z"
        }],
        "habitCompletions": [{
            "id":"01234567-abcd-0000-0000-000000000005",
            "habitId":"01234567-abcd-0000-0000-000000000004",
            "date":"2026-12-18", "completedAt":"2026-12-18T00:01:02.003Z"
        }]
    })).unwrap()
}

#[test]
fn fresh_store_is_null_and_reopen_preserves_exact_records() {
    let file = Fixture::new();
    assert_eq!(load_at(&file.path).unwrap(), Envelope { revision: 0, snapshot: None });
    let snapshot = fixture("Sketch café — नमस्ते");
    let first = save_at(&file.path, 0, snapshot.clone()).unwrap();
    assert_eq!(first.revision, 1);
    assert_eq!(
        serde_json::to_value(load_at(&file.path).unwrap()).unwrap(),
        json!({"revision":1, "snapshot":snapshot})
    );

    let next = fixture("New open task title");
    assert_eq!(save_at(&file.path, 1, next.clone()).unwrap().revision, 2);
    assert_eq!(load_at(&file.path).unwrap(), Envelope { revision: 2, snapshot: Some(next) });
}

#[test]
fn stale_revision_does_not_replace_data() {
    let file = Fixture::new();
    let current = save_at(&file.path, 0, fixture("Saved in another window")).unwrap();
    let error = save_at(&file.path, 0, fixture("Stale edit")).unwrap_err();
    assert_eq!(error, StorageError::conflict(1));
    assert_eq!(
        serde_json::to_value(error).unwrap(),
        json!({"code":"conflict","message":"A newer checkpoint exists. Reload before saving again.","currentRevision":1})
    );
    assert_eq!(load_at(&file.path).unwrap(), current);
}

#[test]
fn concurrent_cold_store_saves_ack_one_revision() {
    let file = Fixture::new();
    let start = Arc::new(Barrier::new(2));
    let run = |title: &'static str| {
        let path = file.path.clone();
        let start = start.clone();
        thread::spawn(move || {
            start.wait();
            save_at(&path, 0, fixture(title))
        })
    };
    let left = run("Left fixture");
    let right = run("Right fixture");
    let first = left.join().unwrap();
    let last = right.join().unwrap();
    match (first, last) {
        (Ok(saved), Err(conflict)) | (Err(conflict), Ok(saved)) => {
            assert_eq!(conflict, StorageError::conflict(1));
            assert_eq!(load_at(&file.path).unwrap(), saved);
        }
        outcomes => panic!("Expected one committed checkpoint and one conflict: {outcomes:?}"),
    }
}

#[test]
fn failed_sql_update_rolls_back_snapshot_and_revision() {
    let file = Fixture::new();
    let before = save_at(&file.path, 0, fixture("Baseline")).unwrap();
    let db = open_at(&file.path).unwrap();
    db.execute_batch(
        "CREATE TRIGGER reject_fixture_write BEFORE UPDATE ON dashboard_checkpoint
         BEGIN SELECT RAISE(ABORT, 'Fictional late SQLite failure'); END;",
    ).unwrap();
    drop(db);
    let error = save_at(&file.path, 1, fixture("Cannot commit")).unwrap_err();
    assert_eq!(error.code, "unavailable");
    assert_eq!(load_at(&file.path).unwrap(), before);
}

#[test]
fn malformed_and_oversize_checkpoints_never_overwrite() {
    let file = Fixture::new();
    let before = save_at(&file.path, 0, fixture("Baseline")).unwrap();
    let mut duplicate = fixture("Duplicate");
    duplicate.tasks.push(duplicate.tasks[0].clone());
    let mut bad_due = fixture("Bad deadline");
    bad_due.tasks[0].extra.insert("dueAt".into(), json!("2026-02-29T09:00:00Z"));
    let mut bad_stage = fixture("Bad stage");
    bad_stage.tasks[0].extra.insert("stageId".into(), json!("missing-stage"));
    let mut bad_field = fixture("Bad custom field");
    bad_field.tasks[0].extra.insert("custom".into(), json!({"missing-field":["Blue"]}));
    let mut bad_habit = fixture("Bad habit check");
    bad_habit.habit_completions[0].habit_id = "01234567-abcd-0000-0000-000000000009".into();
    let mut huge = fixture("Oversize");
    huge.tasks[0].extra.insert("notes".into(), json!("X".repeat(MAX_JSON_BYTES)));
    for invalid in [duplicate, bad_due, bad_stage, bad_field, bad_habit, huge] {
        assert_eq!(save_at(&file.path, 1, invalid).unwrap_err().code, "invalid_snapshot");
        assert_eq!(load_at(&file.path).unwrap(), before);
    }
}

#[test]
fn corrupt_payload_does_not_become_empty_or_get_silently_replaced() {
    let file = Fixture::new();
    save_at(&file.path, 0, fixture("Baseline")).unwrap();
    let db = open_at(&file.path).unwrap();
    db.execute("UPDATE dashboard_checkpoint SET payload = ?", ["not JSON"]).unwrap();
    drop(db);
    assert_eq!(load_at(&file.path).unwrap_err().code, "corrupt");
    assert_eq!(save_at(&file.path, 1, fixture("Replacement")).unwrap_err().code, "corrupt");
    let db = open_at(&file.path).unwrap();
    let retained: (i64, String) = db.query_row("SELECT revision, payload FROM dashboard_checkpoint", [],
        |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
    assert_eq!(retained, (1, "not JSON".into()));
}

#[test]
fn unrelated_zero_tag_database_and_unsupported_version_are_not_adopted() {
    let file = Fixture::new();
    let unrelated = Connection::open(&file.path).unwrap();
    unrelated.execute_batch("CREATE TABLE unrelated(value TEXT); INSERT INTO unrelated VALUES ('keep');").unwrap();
    drop(unrelated);
    let previous = fs::read(&file.path).unwrap();
    assert_eq!(load_at(&file.path).unwrap_err().code, "unsupported_store");
    assert_eq!(save_at(&file.path, 0, fixture("Unrelated")).unwrap_err().code, "unsupported_store");
    assert_eq!(fs::read(&file.path).unwrap(), previous);

    let file = Fixture::new();
    save_at(&file.path, 0, fixture("Current checkpoint")).unwrap();
    let db = open_at(&file.path).unwrap();
    db.pragma_update(None, "user_version", 500).unwrap();
    drop(db);
    let previous = fs::read(&file.path).unwrap();
    assert_eq!(load_at(&file.path).unwrap_err().code, "unsupported_store");
    assert_eq!(fs::read(&file.path).unwrap(), previous);
}

#[test]
fn wall_timestamp_validation_keeps_offsets_and_checks_actual_dates() {
    assert!(timestamp("2024-02-29T01:30:42.987001-05:00"));
    assert!(timestamp("2026-01-01T00:00:00+05:45"));
    for invalid in [
        "2026-02-29T01:30:00Z", "2026-01-01T24:00:00Z", "2026-01-01T00:00:00",
        "2026-01-01T00:00:00+05:80", "2026-01-01T00:00:00.Z", "2026-01-01T00:00:61Z",
    ] {
        assert!(!timestamp(invalid), "{invalid}");
    }
}

#[test]
fn missing_checkpoint_row_cannot_be_reinitialized_silently() {
    let file = Fixture::new();
    save_at(&file.path, 0, fixture("Originally saved fixture")).unwrap();
    let db = open_at(&file.path).unwrap();
    db.execute("DELETE FROM dashboard_checkpoint", []).unwrap();
    drop(db);
    assert_eq!(load_at(&file.path).unwrap_err().code, "corrupt");
    assert_eq!(save_at(&file.path, 0, fixture("Must not replace")).unwrap_err().code, "corrupt");
    let db = open_at(&file.path).unwrap();
    let count: i64 = db.query_row("SELECT count(*) FROM dashboard_checkpoint", [], |r| r.get(0)).unwrap();
    assert_eq!(count, 0);
}
