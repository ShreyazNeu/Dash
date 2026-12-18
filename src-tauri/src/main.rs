#![cfg_attr(all(not(debug_assertions), not(feature = "fixture-profile")), windows_subsystem = "windows")]

mod storage;

use std::{io, path::PathBuf};
use tauri::{webview::NewWindowResponse, Manager, WebviewWindowBuilder};

#[cfg(feature = "fixture-profile")]
fn fixture_profile() -> io::Result<Option<PathBuf>> {
    use std::{env, fs};

    let invalid = || {
        io::Error::new(
            io::ErrorKind::InvalidInput,
            "VOS_DESKTOP_PILOT_FIXTURE_V1: VOS_PILOT_TEST_DIR must name an existing vos-pilot-test-* directory directly in the system temp folder",
        )
    };
    let requested = PathBuf::from(env::var_os("VOS_PILOT_TEST_DIR").ok_or_else(invalid)?);
    let Some(name) = requested.file_name().and_then(|name| name.to_str()) else {
        return Err(invalid());
    };
    if !requested.is_absolute() || !name.starts_with("vos-pilot-test-") {
        return Err(invalid());
    }
    fn is_alias(metadata: &fs::Metadata) -> bool {
        #[cfg(windows)]
        {
            use std::os::windows::fs::MetadataExt;
            // FILE_ATTRIBUTE_REPARSE_POINT includes junctions as well as symlinks.
            metadata.file_attributes() & 0x400 != 0
        }
        #[cfg(not(windows))]
        {
            metadata.file_type().is_symlink()
        }
    }
    let root = env::temp_dir().canonicalize()?;
    let metadata = fs::symlink_metadata(&requested)?;
    let canonical = requested.canonicalize()?;
    if !metadata.is_dir() || is_alias(&metadata) || canonical.parent() != Some(root.as_path()) {
        return Err(invalid());
    }
    for leaf in ["dashboard-test.sqlite3", "dashboard-test.sqlite3-wal", "dashboard-test.sqlite3-shm", "dashboard-test.sqlite3-journal", "webview"] {
        match fs::symlink_metadata(canonical.join(leaf)) {
            Ok(metadata) if is_alias(&metadata) => return Err(invalid()),
            Ok(_) => {}
            Err(error) if error.kind() == io::ErrorKind::NotFound => {}
            Err(error) => return Err(error),
        }
    }
    Ok(Some(canonical))
}

#[cfg(not(feature = "fixture-profile"))]
fn fixture_profile() -> io::Result<Option<PathBuf>> {
    if std::env::var_os("VOS_PILOT_TEST_DIR").is_some() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "The normal desktop executable does not accept a fixture profile",
        ));
    }
    Ok(None)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let (db_dir, webview_dir) = match fixture_profile()? {
                Some(test) => (test.clone(), test.join("webview")),
                None => {
                    let local = app.path().app_local_data_dir()?;
                    (local.clone(), local.join("webview"))
                }
            };
            app.manage(storage::StoragePath(db_dir.join("dashboard-test.sqlite3")));
            let window = WebviewWindowBuilder::from_config(app.handle(), &app.config().app.windows[0])?
                .data_directory(webview_dir)
                .on_navigation(|url| {
                    matches!(
                        (url.scheme(), url.host_str(), url.port()),
                        ("https", Some("tauri.localhost"), None) | ("tauri", Some("localhost"), None)
                    ) || (cfg!(not(feature = "custom-protocol"))
                        && url.scheme() == "http"
                        && url.host_str() == Some("127.0.0.1")
                        && url.port() == Some(1420))
                })
                .on_new_window(|_, _| NewWindowResponse::Deny);
            #[cfg(all(windows, feature = "fixture-profile"))]
            let window = {
                let port = std::env::var("VOS_PILOT_TEST_PORT").ok()
                    .and_then(|raw| raw.parse::<u16>().ok())
                    .filter(|port| *port > 1024)
                    .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "Missing fixture loopback port"))?;
                eprintln!("Creating isolated fixture WebView on localhost port {port}");
                window.devtools(true).additional_browser_args(&format!(
                    "--remote-debugging-address=127.0.0.1 --remote-debugging-port={port}"
                ))
            };
            window.build()?;
            #[cfg(feature = "fixture-profile")]
            eprintln!("Fixture WebView created");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            storage::load_dashboard,
            storage::save_dashboard,
        ])
        .run(tauri::generate_context!())
        .expect("run the vOS desktop test application");
}
