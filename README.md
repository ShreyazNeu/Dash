# vOS Dashboard

vOS is a local-first personal workspace for tasks, scheduling, and progress tracking. It includes a customizable home dashboard and themes. No account is required.

## Run the web app

On Windows, macOS, or Linux, install Node.js 24 and run these commands from the repository folder:

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4173/ in your browser.

## Run the Windows desktop app

For 64-bit Windows, download the standalone executable from the [Releases page](https://github.com/ShreyazNeu/Dash/releases) when a release is available. Save it in a folder you can find and double-click it. No installer, Node.js, Rust, compiler, or local server is needed to open the prebuilt app. It requires Microsoft Edge WebView2 Runtime.

When updating, close the app before opening the newer executable. Back up your data first. If Windows warns about the file, verify the download came from this repository rather than disabling Windows security protections.

### Build the executable from source

Install Node.js 24, Rust with the MSVC toolchain, the Microsoft C++ Build Tools with a Windows SDK, and Microsoft Edge WebView2 Runtime. Run `npm ci` and then `npm run desktop:build`. The command prints the output executable path.

## Data and backups

The web app stores data in your browser profile. The Windows desktop app stores core records in a local SQLite database and keeps some visual settings and assets in its own webview profile. The two versions do not sync automatically. Export a backup from Settings before clearing browser data or moving to a new device, and check what the export includes.

## Project status

vOS is a completed portfolio project. It is shared as-is, with no planned maintenance or support.
