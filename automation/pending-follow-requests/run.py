#!/usr/bin/env python3
"""Cancel pending Instagram requests using an open macOS Chrome window."""
import argparse
import json
import random
import subprocess
import sys
import time
from urllib.parse import quote

MANAGER = 'first tab of front window whose URL starts with "https://secreta.github.io/Instagram-Manager/"'


def applescript(script):
    result = subprocess.run(['osascript', '-e', script], capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return result.stdout.strip()


def evaluate(tab, code):
    return applescript('tell application "Google Chrome" to execute ' + tab + ' javascript ' + json.dumps(code))


def wait_for(test, attempts=20, delay=0.5):
    for _ in range(attempts):
        result = test()
        if result:
            return result
        time.sleep(delay)
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--count', type=int, default=50, help='maximum accounts to process (default: 50)')
    args = parser.parse_args()
    if args.count < 1:
        parser.error('--count must be at least 1')

    manager = '(' + MANAGER + ')'
    completed = 0
    username = None
    canceled = False
    try:
        for _ in range(args.count):
            username = None
            canceled = False
            info = json.loads(evaluate(manager, "JSON.stringify({status:document.querySelector('[data-filter=status]')?.value, first:(()=>{let r=document.querySelector('.account-row');return r?{username:r.querySelector('a')?.textContent.trim().slice(1),removed:r.querySelector('[data-act=requestRemoved]')?.disabled}:null})()})"))
            if info['status'] != 'Unreviewed':
                raise RuntimeError('Set the Pending Follow Requests Status filter to Unreviewed first.')
            if not info['first']:
                print('No unreviewed accounts remain.', flush=True)
                break
            if info['first']['removed'] or not info['first']['username']:
                raise RuntimeError('The first account is already marked removed or cannot be identified.')
            username = info['first']['username']
            url = 'https://www.instagram.com/' + quote(username, safe='._') + '/'
            tab_id = int(applescript('tell application "Google Chrome" to get id of (make new tab at end of tabs of front window with properties {URL:' + json.dumps(url) + '})'))
            tab = 'tab id ' + str(tab_id) + ' of front window'

            def profile_ready():
                raw = evaluate(tab, "JSON.stringify({url:location.href,requested:Array.from(document.querySelectorAll('button')).some(e=>e.textContent.trim()==='Requested')})")
                state = json.loads(raw)
                return state['url'].lower().split('?')[0] == url.lower() and state['requested']

            if not wait_for(profile_ready, attempts=20, delay=1):
                raise RuntimeError('The profile did not show a pending request; check the open tab.')
            evaluate(tab, "Array.from(document.querySelectorAll('button')).find(e=>e.textContent.trim()==='Requested').click(); 'ok'")
            if not wait_for(lambda: evaluate(tab, "document.body.innerText.includes('If you change your mind') && Array.from(document.querySelectorAll('button')).some(e=>e.textContent.trim()==='Unfollow') ? 'yes':'no'") == 'yes'):
                raise RuntimeError('The cancellation confirmation did not appear; check the open tab.')
            evaluate(tab, "Array.from(document.querySelectorAll('button')).find(e=>e.textContent.trim()==='Unfollow').click(); 'ok'")
            canceled = True

            def canceled_on_profile():
                buttons = json.loads(evaluate(tab, "JSON.stringify(Array.from(document.querySelectorAll('button')).map(e=>e.textContent.trim()))"))
                return 'Requested' not in buttons and 'Follow' in buttons

            if not wait_for(canceled_on_profile, attempts=15, delay=1):
                raise RuntimeError('Could not verify the cancellation; check the open tab.')
            mark = evaluate(manager, "(()=>{let r=Array.from(document.querySelectorAll('.account-row')).find(e=>e.querySelector('a')?.textContent.trim()===" + json.dumps('@' + username) + ");let b=r?.querySelector('[data-act=requestRemoved]');if(!b||b.disabled)return 'missing';b.click();return 'marked'})()")
            if mark != 'marked':
                raise RuntimeError('Could not mark the canceled request in Instagram Manager.')
            if not wait_for(lambda: evaluate(manager, "document.querySelector('.account-row a')?.textContent.trim()||''") != '@' + username, attempts=15):
                raise RuntimeError('Could not verify that Instagram Manager saved the mark.')
            applescript('tell application "Google Chrome" to close ' + tab)
            completed += 1
            print(f'{completed}/{args.count}: @{username} canceled, marked, and closed', flush=True)
            if completed < args.count:
                time.sleep(random.uniform(1, 2))
    except (RuntimeError, ValueError, json.JSONDecodeError) as exc:
        print(f'Stopped after {completed} completed: {exc}', file=sys.stderr)
        if username and canceled:
            print(f'Check @{username}: cancellation was attempted; verify its Instagram and manager status before retrying.', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
