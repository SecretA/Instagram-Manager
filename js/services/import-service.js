import { Instagram } from '../core/constants.js';
import { usernameFromUrl } from '../utils/instagram-utils.js';
import { isTimestamp } from '../utils/validation-utils.js';

export const ImportService = (() => {
  function list(root,kind) {
    const wrapper = 'relationships_' + kind;
    if (Array.isArray(root)) return root;
    if (root && typeof root === 'object') {
      if (Object.hasOwn(root,wrapper)) return list(root[wrapper],kind);
      const keys = Object.keys(root);
      if (keys.length === 1 && !keys[0].startsWith('relationships_') && !Array.isArray(root[keys[0]])) return list(root[keys[0]], kind);
    }
    throw Error('Unrecognized ' + kind + ' list structure.');
  }
  function collect(root,kind,accounts) {
    for (const record of list(root,kind)) {
      if (!record || typeof record !== 'object') throw Error('Invalid relationship record.');
      const items = record.string_list_data;
      if (items !== undefined && !Array.isArray(items)) throw Error('Invalid string_list_data.');
      for (const item of items?.length ? items : [record]) {
        const username = Instagram.username(item.value || record.title || usernameFromUrl(item.href));
        const raw = item.timestamp;
        const timestamp = raw == null ? null : Number(raw);
        if (timestamp !== null && !isTimestamp(timestamp)) throw Error('Invalid relationship timestamp.');
        if (!accounts.has(username) || timestamp > (accounts.get(username).timestamp ?? -1))
          accounts.set(username,{username,timestamp,url:Instagram.url(username)});
      }
    }
  }
  function htmlRecords(source,kind) {
    const template = document.createElement('template');
    template.innerHTML = source;
    const records = [];
    for (const link of template.content.querySelectorAll('a[href]')) {
      const username = usernameFromUrl(link.getAttribute('href'));
      if (username) records.push({value:username});
    }
    if (!records.length) {
      const title = template.content.querySelector('title')?.textContent.trim().toLowerCase();
      if (title !== kind || template.content.querySelector('a[href]')) {
        throw Error('Unrecognized ' + kind + ' HTML export.');
      }
    }
    return records;
  }
  return { async parse(files) {
    const parts = new Set(), followers = new Map(), following = new Map();
    let hasFollowing = false;
    for (const file of files) {
      const name = file.name.toLowerCase();
      const match = /^followers(?:_([1-9]\d*))?\.(json|html)$/.exec(name);
      const kind = match ? 'followers' : 'following';
      if (!match && !/^following\.(json|html)$/.test(name)) throw Error('Unexpected file: ' + file.name);
      const part = Number(match?.[1] || 1);
      if (match ? parts.has(part) : hasFollowing) throw Error('Duplicate file: ' + file.name);
      if (match) parts.add(part); else hasFollowing = true;
      try {
        const source = await file.text();
        const records = name.endsWith('.html') ? htmlRecords(source,kind) : JSON.parse(source);
        collect(records,kind,match ? followers : following);
      }
      catch (error) { throw Error(file.name + ': ' + error.message); }
    }
    if (!hasFollowing || !parts.size) throw Error('Select the following file and every followers file from the same JSON or HTML export.');
    for (let i = 1; i <= parts.size; i++) if (!parts.has(i)) throw Error('Missing followers part ' + i + '.');
    return {followers:[...followers.values()],following:[...following.values()]};
  }};
})();
