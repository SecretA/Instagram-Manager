# Cancel pending follow requests

This macOS automation uses your open Google Chrome window and its existing Instagram session. It processes the first unreviewed account in Instagram Manager repeatedly: open the profile, cancel and verify the pending request, mark it removed in the manager, and close the profile tab. It pauses a random 1–2 seconds between completed accounts. Instagram may still impose limits or ask for verification.

## Setup

1. Open Chrome on macOS in the profile containing your Instagram Manager data, and sign in to Instagram. Keep Chrome's window open and in front of other Chrome windows throughout the run.
2. Open [Pending Follow Requests](https://secreta.github.io/Instagram-Manager/#Pending%20Follow%20Requests) in that window and set **Status** to **Unreviewed**. The app uses browser-local data, so use the same Chrome profile where you imported the export.
3. In Chrome, enable **View → Developer → Allow JavaScript from Apple Events**. macOS may also ask you to allow your terminal or Codex to control Chrome.
4. Ensure Python 3 is installed. No Python packages are required.

## Run

From the project root, test one account:

```sh
python3 automation/pending-follow-requests/run.py --count 1
```

Run a batch of 50 (the default):

```sh
python3 automation/pending-follow-requests/run.py --count 50
```

Keep the manager tab and Chrome window open. Avoid switching Chrome windows or manually changing the manager page while the script is running. Press Ctrl+C to stop; check the open profile and manager before restarting, since an interruption can occur between canceling and recording a request. The script stops when it cannot verify a step, leaving the current profile open for inspection. The list is based on an export, so a request may have changed since it was imported. The script stops rather than guessing when a profile no longer shows **Requested**.

The Chrome Apple Events setting lets authorized local applications run JavaScript in Chrome. You can turn it off again after using the automation.
