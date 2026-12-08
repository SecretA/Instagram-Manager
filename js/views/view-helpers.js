import { account, data, esc, main, persist, setAccount, toast } from '../core/state.js';
import { navigate, render } from '../router.js';

export const q = selector => main.querySelector(selector);

export function heading(title, description) {
  return '<h1>' + esc(title) + '</h1><p class="manage-intro">' + esc(description) + '</p>';
}

export function panel(title, html) {
  return '<section class="manage-panel"><h2>' + esc(title) + '</h2>' + html + '</section>';
}

export function options(items, selected) {
  return items.map(([value, text]) =>
    '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' +
    esc(text) + '</option>'
  ).join('');
}

export function handle(selector, event, action) {
  q(selector)?.addEventListener(event, async e => {
    e.preventDefault();
    const element = e.currentTarget;
    const button = element.matches('form') ? element.querySelector('[type=submit]') : element;
    if (button.disabled) return;
    button.disabled = true;
    try {
      await action(e);
    } catch (error) {
      toast(error.message);
      const status = q('.manage-error');
      if (element.isConnected && status) status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

let saving = false;

export async function commit(accounts, username, message, destination) {
  if (saving) throw Error('Please wait for the current save to finish.');
  const owner = account;
  const page = main.firstElementChild;
  saving = true;
  try {
    await persist({...data, accounts});
    const stillHere = page === main.firstElementChild && owner === account;
    const activeUser = stillHere ? username : account?.username;
    data.accounts = accounts;
    setAccount(accounts.find(item => item.username === activeUser) || accounts[0] || null);
    if (destination && stillHere) navigate(destination);
    else render();
    toast(message);
  } finally {
    saving = false;
  }
}
