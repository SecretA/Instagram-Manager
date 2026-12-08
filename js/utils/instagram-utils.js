export function isUsername(value) {
  return typeof value === 'string' && /^[a-z0-9._]{1,30}$/.test(value);
}

export function normalizeUsername(value) {
  const name = String(value ?? '').trim().replace(/^@/, '').toLowerCase();
  if (!isUsername(name)) throw Error('Enter a valid Instagram username.');
  return name;
}

export function profileUrl(username) {
  return 'https://www.instagram.com/' + normalizeUsername(username) + '/';
}

export function usernameFromUrl(href) {
  try {
    const url = new URL(href);
    if (!['www.instagram.com','instagram.com'].includes(url.hostname)) return '';
    return url.pathname.match(/^\/(?:_u\/)?([\w.]+)\/?$/)?.[1] || '';
  } catch { return ''; }
}
