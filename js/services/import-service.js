import { Instagram } from '../core/constants.js';
import { connectionLists } from '../core/connection-lists.js';
import { profileImageUrl, usernameFromUrl } from '../utils/instagram-utils.js';
import { isTimestamp } from '../utils/validation-utils.js';

export const ImportService = (() => {
  function list(root,kind) {
    const wrappers = ['relationships_' + kind, kind];
    if (kind === "profiles_you've_favorited") wrappers.push('relationships_feed_favorites', 'relationships_favorites');
    if (kind === 'recent_follow_requests') wrappers.push('relationships_permanent_follow_requests');
    if (Array.isArray(root)) return root;
    if (root && typeof root === 'object') {
      for (const wrapper of wrappers) {
        if (Object.hasOwn(root,wrapper)) return list(root[wrapper],kind);
      }
      if (Object.hasOwn(connectionLists,kind) && Array.isArray(root.label_values)) return [root];
      const keys = Object.keys(root);
      if (keys.length === 1 && !keys[0].startsWith('relationships_') && !Array.isArray(root[keys[0]])) return list(root[keys[0]], kind);
    }
    throw Error('Unrecognized ' + kind + ' list structure.');
  }
  function collect(root,kind,accounts) {
    for (const record of list(root,kind)) {
      if (!record || typeof record !== 'object') throw Error('Invalid relationship record.');
      const fields = Array.isArray(record.label_values)
        ? new Map(record.label_values.map(field => [field.label?.toLowerCase(), field.value]))
        : new Map();
      const items = record.string_list_data;
      if (items !== undefined && !Array.isArray(items)) throw Error('Invalid string_list_data.');
      for (const item of items?.length ? items : [record]) {
        const username = Instagram.username(fields.get('username') || item.value || record.title || usernameFromUrl(fields.get('url') || item.href));
        const raw = item.timestamp ?? record.timestamp;
        const timestamp = raw == null ? null : Number(raw);
        if (timestamp !== null && !isTimestamp(timestamp)) throw Error('Invalid relationship timestamp.');
        const previous = accounts.get(username);
        const photo = profileImageUrl(item.profile_picture_url || record.profile_picture_url);
        if (!previous || (timestamp ?? -1) > (previous.timestamp ?? -1)) {
          const imageUrl = photo || previous?.imageUrl;
          accounts.set(username,{username,timestamp,url:Instagram.url(username),...(imageUrl ? {imageUrl} : {})});
        } else if (photo && !previous.imageUrl) {
          previous.imageUrl = photo;
        }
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
      const titles = [kind.replaceAll('_',' '), connectionLists[kind]?.toLowerCase()];
      if (!titles.includes(title) || title === undefined || template.content.querySelector('a[href]')) {
        throw Error('Unrecognized ' + kind + ' HTML export.');
      }
    }
    return records;
  }
  return { async parse(files) {
    const parts = new Set(), followers = new Map(), following = new Map();
    const connections = {};
    let hasFollowing = false;
    for (const file of files) {
      const name = file.name.toLowerCase();
      const match = /^followers(?:_([1-9]\d*))?\.(json|html)$/.exec(name);
      const namedList = /^(.+)\.(json|html)$/.exec(name)?.[1];
      const kind = match ? 'followers' : namedList;
      const extra = Object.hasOwn(connectionLists,kind);
      if (!match && kind !== 'following' && !extra) throw Error('Unexpected file: ' + file.name);
      const part = Number(match?.[1] || 1);
      if (match ? parts.has(part) : extra ? Object.hasOwn(connections,kind) : hasFollowing) {
        throw Error('Duplicate file: ' + file.name);
      }
      if (match) parts.add(part);
      if (kind === 'following') hasFollowing = true;
      const rows = extra ? new Map() : match ? followers : following;
      try {
        const source = await file.text();
        const records = name.endsWith('.html') ? htmlRecords(source,kind) : JSON.parse(source);
        collect(records,kind,rows);
        if (extra) connections[kind] = [...rows.values()];
      }
      catch (error) { throw Error(file.name + ': ' + error.message); }
    }
    if (!hasFollowing || !parts.size) throw Error('Select the following file and every followers file from the same JSON or HTML export.');
    for (let i = 1; i <= parts.size; i++) if (!parts.has(i)) throw Error('Missing followers part ' + i + '.');
    return {followers:[...followers.values()],following:[...following.values()],
      ...(Object.keys(connections).length ? {connections} : {})};
  }};
})();
