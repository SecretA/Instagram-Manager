# Unfollow accounts that do not follow back

This macOS automation uses your open Google Chrome window and Instagram session. For each account in the **Not Following Back** list, it opens the first unreviewed profile, unfollows it, verifies the profile's follow button changed, marks the account reviewed in Instagram Manager, and closes the profile tab. It pauses a random 1–3 seconds between completed accounts. Instagram may still impose limits or ask for verification.

The manager's list comes from the latest imported snapshot, not a live check. Follow relationships can change after export, so review the list and use a recent, complete export before running the script. Marking an account reviewed is stored locally in Instagram Manager.

## Setup

1. Open Chrome on macOS in the profile containing your Instagram Manager data, and sign in to Instagram. Keep that Chrome window in front of other Chrome windows throughout the run.
2. Open [Not Following Back](https://secreta.github.io/Instagram-Manager/#Not%20Following%20Back) in that window and set **Status** to **Unreviewed**. Use the same Chrome profile where you imported the export.
3. In Chrome, enable **View → Developer → Allow JavaScript from Apple Events**. macOS may also ask you to allow your terminal or Codex to control Chrome.
4. Ensure Python 3 is installed. No Python packages are required. Instagram's interface must be in English.

## Run

From the project root, test one account:

```sh
python3 automation/unfollow-not-following-back/run.py --count 1
```

For a batch of 50 (the default):

```sh
python3 automation/unfollow-not-following-back/run.py --count 50
```

Keep the manager tab and Chrome window open. Avoid switching Chrome windows or changing the manager page during a run. Press Ctrl+C to stop; check the open profile and manager before restarting, since an interruption can occur between unfollowing and recording the review. The script stops when it cannot verify a step and leaves the current profile open for inspection. Instagram interface changes may require updating the script.

The Chrome Apple Events setting lets authorized local applications run JavaScript in Chrome. You can turn it off again afterward.
