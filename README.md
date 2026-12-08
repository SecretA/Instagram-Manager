# Instagram Follower Manager

Orbit is a browser-local dashboard for comparing official Instagram exports. It uses native JavaScript modules, IndexedDB and LocalStorage. No build step, credentials, API keys, or dependencies are required.

## Run locally

Double-click **index.html** in this folder to open the app directly in Chrome. All application scripts and styles are embedded. No Python, installation, internet connection, or local server is required. Keep the file in a consistent location and use the same browser profile for subsequent imports.

## Import an account

1. In Instagram, open Meta Accounts Center → Your information and permissions → Export your information.
2. Create an export for your Instagram account and choose export to device. Select Followers and Following under Connections, JSON or HTML format, and the All Time date range.
3. Download and unzip the export. In **Import Data**, select the following file and every followers file from the same export. Enter the account username and effective date.
4. Import a later snapshot to see changes. The first snapshot establishes a baseline. The app detects gaps in numbered files. Only you can confirm that the final part was included and the files came from the same full export.

## Explore and manage

Click a dashboard card to inspect its list or corresponding analysis. Search and filter accounts, open profiles manually, mark reviewed accounts, and export the filtered list. Snapshot History compares two effective dates. A missing username can reflect an unfollow, rename, deletion, deactivation, or incomplete export. Historical detections are recalculated when you insert or delete a snapshot.

Settings manages accounts, appearance, and backups. Export a JSON backup before clearing browser storage, moving to a different origin, or switching browser profiles. Restoration replaces the current workspace after validation and confirmation. Backups and CSV downloads contain personal data in plaintext. Opening a profile navigates a separate tab to Instagram.

## Test

To run the developer test suite, serve the project with `python3 -m http.server 8000 --bind 127.0.0.1` from its directory. Then open **http://localhost:8000/tests/test-runner.html**. The browser suite uses synthetic Instagram exports and a separate test database. For manual testing, import the files in tests/fixtures/first and then tests/fixtures/second using separate effective dates to reproduce the Alice, Bob, Charlie and Emily example. The three JSON files directly under tests/fixtures provide a separate multipart example.

## Deploy

Upload index.html to an HTTPS static host. Include js/, css/ and tests/ to host the development sources and acceptance suite. Serve JavaScript files with a JavaScript MIME type. Hash navigation works on subdirectories without server rewrite rules. Keep real exports and backup downloads outside the published directory.
