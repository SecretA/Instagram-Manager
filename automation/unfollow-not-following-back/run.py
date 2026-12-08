#!/usr/bin/env python3
"""Unfollow unreviewed accounts from Instagram Manager using macOS Chrome."""
import argparse
import json
import random
import subprocess
import sys
import time
from urllib.parse import quote

MANAGER = 'first tab of front window whose URL starts with "https://secreta.github.io/Instagram-Manager/"'
HEADER = "document.querySelector('main header')"


def applescript(script):
    result = subprocess.run(['osascript', '-e', script], capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return result.stdout.strip()


def evaluate(tab, code):
    return applescript('tell application "Google Chrome" to execute ' + tab + ' javascript ' + json.dumps(code))


def wait_for(test, attempts=20, delay=0.5):
    for _ in range(attempts):
        if test():
            return True
        time.sleep(delay)
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--count', type=int, default=50, help='maximum accounts to process (default: 50)')
    args = parser.parse_args()
    if args.count < 1:
        parser.error('--count must be at least 1')

    manager = '(' + MANAGER + ')'
    completed = 0
    username = None
    unfollow_attempted = False
    try:
        for _ in range(args.count):
            username = None
            unfollow_attempted = False
            info = json.loads(evaluate(manager, "JSON.stringify({heading:document.querySelector('.accounts-view h1')?.textContent.trim(),status:document.querySelector('[data-filter=status]')?.value,username:document.querySelector('.account-row a')?.textContent.trim().slice(1)||null})"))
            if info['heading'] != 'Not Following Back' or info['status'] != 'Unreviewed':
                raise RuntimeError('Open Not Following Back and set Status to Unreviewed first.')
            if not info['username']:
                print('No unreviewed accounts remain.', flush=True)
                break
            username = info['username']
            url = 'https://www.instagram.com/' + quote(username, safe='._') + '/'
            tab_id = int(applescript('tell application "Google Chrome" to get id of (make new tab at end of tabs of front window with properties {URL:' + json.dumps(url) + '})'))
            tab = 'tab id ' + str(tab_id) + ' of front window'

            def following():
                state = json.loads(evaluate(tab, "JSON.stringify({url:location.href,following:Array.from((" + HEADER + "?.querySelectorAll('button'))||[]).some(e=>e.textContent.trim()==='Following')})"))
                return state['url'].lower().split('?')[0] == url.lower() and state['following']

            if not wait_for(following, attempts=20, delay=1):
                raise RuntimeError('The profile did not show Following; check the open tab.')
            evaluate(tab, "Array.from(" + HEADER + ".querySelectorAll('button')).find(e=>e.textContent.trim()==='Following').click(); 'ok'")
            if not wait_for(lambda: evaluate(tab, "Array.from(document.querySelectorAll('[role=dialog] button, [role=dialog] [role=button]')).some(e=>e.textContent.trim()==='Unfollow')?'yes':'no'") == 'yes'):
                raise RuntimeError('The Unfollow option did not appear; check the open tab.')
            unfollow_attempted = True
            evaluate(tab, "Array.from(document.querySelectorAll('[role=dialog] button, [role=dialog] [role=button]')).find(e=>e.textContent.trim()==='Unfollow').click(); 'ok'")

            def unfollowed():
                return evaluate(tab, "(()=>{let h=" + HEADER + ";if(!h)return 'no';let b=Array.from(h.querySelectorAll('button')).map(e=>e.textContent.trim());return !b.includes('Following') && (b.includes('Follow')||b.includes('Follow back'))?'yes':'no'})()") == 'yes'

            if not wait_for(unfollowed, attempts=15, delay=1):
                raise RuntimeError('Could not verify the unfollow; check the open tab.')
            mark = evaluate(manager, "(()=>{let r=Array.from(document.querySelectorAll('.account-row')).find(e=>e.querySelector('a')?.textContent.trim()===" + json.dumps('@' + username) + ");let b=r?.querySelector('[data-act=reviewed][aria-pressed=false]');if(!b)return 'missing';b.click();return 'marked'})()")
            if mark != 'marked':
                raise RuntimeError('Could not mark the account reviewed in Instagram Manager.')
            if not wait_for(lambda: evaluate(manager, "document.querySelector('.account-row a')?.textContent.trim()||''") != '@' + username, attempts=15):
                raise RuntimeError('Could not verify that Instagram Manager saved the review.')
            applescript('tell application "Google Chrome" to close ' + tab)
            completed += 1
            print(f'{completed}/{args.count}: @{username} unfollowed, reviewed, and closed', flush=True)
            if completed < args.count:
                time.sleep(random.uniform(1, 3))
    except (RuntimeError, ValueError, json.JSONDecodeError) as exc:
        print(f'Stopped after {completed} completed: {exc}', file=sys.stderr)
        if username and unfollow_attempted:
            print(f'Check @{username}: unfollow was attempted; verify Instagram and manager status before retrying.', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
