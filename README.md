# Instagram Manager

[Open Instagram Manager on GitHub Pages](https://secreta.github.io/Instagram-Manager/).

Instagram Manager is a browser-local dashboard for comparing official Instagram exports. It uses native JavaScript modules, IndexedDB and LocalStorage. No build step, credentials, API keys, or dependencies are required.

## Run locally

Double-click **index.html** in this folder to open the app directly in Chrome. Keep `favicon.svg` next to it for the site icon. All application scripts and styles are embedded. No Python, installation, internet connection, or local server is required. Keep the file in a consistent location and use the same browser profile for subsequent imports.

## Import an account

1. In Instagram, open Meta Accounts Center → Your information and permissions → Export your information.
2. Create an export for your Instagram account and choose export to device. Select Followers and Following under Connections, JSON or HTML format, and the All Time date range.
3. Download and unzip the export. In **Import Data**, select all files from the same `followers_and_following` folder. The following file and every follower part are required. Enter the account username and effective date.
4. Import a later snapshot to see changes. The first snapshot establishes a baseline. The app detects gaps in numbered files. Only you can confirm that the final part was included and the files came from the same full export.

## Explore and manage

Click a dashboard card to inspect its list or corresponding analysis. Search and filter accounts, open profiles manually, mark reviewed accounts, and export the filtered list. Snapshot History compares two effective dates. A missing username can reflect an unfollow, rename, deletion, deactivation, or incomplete export. Historical detections are recalculated when you insert or delete a snapshot.

The **Connections** section shows the latest snapshot’s blocked profiles, pending and recent follow requests, Instagram favorites, recently unfollowed profiles, removed suggestions, and restricted profiles. Instagram favorites come from the export. The Favorites screen in Settings shows accounts you marked in the app.

Account lists offer 25, 50, or 100 items per page and remember your selection in the browser. Profile photos load from Instagram’s CDN when the imported data contains a photo URL. Initials appear when the photo is missing or unavailable.

Select individual accounts or use **Select this page**, choose a **Bulk edit** action, and click **Apply**. You can build a selection across pages. Changing the search or filters clears the selection. Pending Follow Requests also offers **Mark request reviewed**.

Settings manages accounts, appearance, and backups. If an existing workspace opens empty, return to the original site address (or the original `index.html` path) in the browser profile you used to import it. Each browser profile and site address has its own storage. If you have a JSON backup, restore it from Settings. Export a JSON backup before clearing browser storage, moving to a different origin, or switching browser profiles. Restoration replaces the current workspace after validation and confirmation. Backups and CSV downloads contain personal data in plaintext. Opening a profile navigates a separate tab to Instagram.

Optional macOS Chrome automations can [cancel pending follow requests](automation/pending-follow-requests/README.md) or [unfollow accounts that do not follow back](automation/unfollow-not-following-back/README.md).

## Test

To run the developer test suite, serve the project with `python3 -m http.server 8000 --bind 127.0.0.1` from its directory. Then open **http://localhost:8000/tests/test-runner.html**. The browser suite uses synthetic Instagram exports and a separate test database. For manual testing, import the files in tests/fixtures/first and then tests/fixtures/second using separate effective dates to reproduce the Alice, Bob, Charlie and Emily example. The three JSON files directly under tests/fixtures provide a separate multipart example.

## Deploy

After editing scripts in `index.html`, run `python3 tests/check-standalone.py --update` and commit the updated HTML. The GitHub Actions check verifies that the embedded scripts match their Content Security Policy hashes.

The standalone app is hosted on GitHub Pages at the link above. Publish `index.html` and `favicon.svg` at the site root. Hash navigation works under the repository path. Keep real exports and backups outside the published directory.
