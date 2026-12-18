<p align="center">
  <img src="public/icon-192.png" width="76" height="76" alt="">
</p>

<h1 align="center">vOS Dashboard</h1>

<p align="center">A local-first workspace for planning your day, staying focused, and seeing your progress.</p>

<p align="center">
  <a href="https://github.com/ShreyazNeu/Dash/releases"><strong>Download for Windows</strong></a>
  &nbsp;·&nbsp; <a href="#run-in-your-browser">Run in your browser</a>
  &nbsp;·&nbsp; <a href="LICENSE">MIT License</a>
</p>

<p align="center">
  <img src="docs/dashboard-light.png" width="960" alt="vOS Dashboard in the light Paper theme, showing today's focus, weekly goals, tasks, deadlines, and progress">
  <br><sub>The Paper theme, shown with sample tasks.</sub>
</p>

## What you can do

| Plan | Focus | Review |
| :--- | :--- | :--- |
| Organize tasks by area and priority, schedule them on the calendar, and see what’s due. | Pin the tasks that matter, see what’s next, and start a focus session. | Track weekly goals and see completed work in History, progress charts, and the activity heatmap. |

Rearrange your Home cards and make the workspace yours with built-in themes or Theme Studio. No account or hosted database is required.

## Get started

| Option | Platforms | What you need |
| :--- | :--- | :--- |
| [Portable desktop app](#windows-desktop-app) | 64-bit Windows (x64) | Microsoft Edge WebView2 Runtime |
| [Local web app](#run-in-your-browser) | Windows, macOS, Linux | Node.js 24 and a browser |

### Windows desktop app

1. Open [GitHub Releases](https://github.com/ShreyazNeu/Dash/releases) and download the Windows `.exe` from **Assets**.
2. Save it wherever you keep your apps and double-click to run it.

No installer, compiler, or local web server is needed for the prebuilt app. Back up your data and close the running app before opening a newer executable.

### Run in your browser

Clone or download this repository, then run these commands in its folder:

```sh
npm ci
npm run build
npm start
```

Open [127.0.0.1:4173](http://127.0.0.1:4173/) while the server is running. Use the same address and browser profile each time to access your saved data.

## Data and backups

| Version | Where your data lives |
| :--- | :--- |
| Web | IndexedDB in the browser profile you use for Dash. Clearing site data can remove it. |
| Windows desktop | Core records in a local SQLite database; some appearance assets and timer state in the app’s own WebView profile. |

The web and desktop versions do **not** sync automatically. Use **Settings → Backup** to export a copy before resetting a profile or switching devices. Check what the export includes before deleting an original.

## Built with

**React, TypeScript, Vite, and Tailwind CSS** for the interface, **Three.js** for the 3D visuals, and **Tauri, Rust, and SQLite** for the Windows app. The web version uses **Dexie** for IndexedDB access.

<details>
<summary>Build the Windows executable from source</summary>

On Windows, install Node.js 24, Rust with the MSVC toolchain, Microsoft C++ Build Tools with a Windows SDK, and Microsoft Edge WebView2 Runtime. From the repository folder:

```sh
npm ci
npm run desktop:build
```

The build prints the executable path.

</details>

## License

[MIT](LICENSE). vOS is a portfolio project shared as-is. Ongoing maintenance and support are not planned.
