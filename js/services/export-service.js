import { Instagram } from '../core/constants.js';
import { AccountRepository } from '../repositories/account-repository.js';
import { connectionLists } from '../core/connection-lists.js';
import { isUsername, profileImageUrl } from '../utils/instagram-utils.js';
import { isRecord, isTimestamp } from '../utils/validation-utils.js';

export const ExportService = (() => {
  function download(contents,type,filename) {
    const url = URL.createObjectURL(new Blob([contents],{type}));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  function csv(rows,filename = 'accounts.csv') {
    const columns = ['username','url','timestamp','lastSeen','lostDate','stillFollowing','returned','reviewed','favorite','ignored'];
    function field(value) {
      let str = String(value ?? '');
      if (/^\s*[=+@-]/.test(str) || /^[\t\r\n]/.test(str)) str = "'" + str;
      return '"' + str.replaceAll('"','""') + '"';
    }
    const lines = rows.map(row => columns.map(c => field(c === 'url' ? Instagram.url(row.username) : row[c])).join(','));
    download('\uFEFF' + [columns.join(','),...lines].join('\r\n'),'text/csv;charset=utf-8',filename.endsWith('.csv') ? filename : filename + '.csv');
  }
  function backup(data,preferences = {}) {
    download(JSON.stringify({version:1,data,preferences}),'application/json','instagram-follower-manager-backup.json');
  }
  function restore(input) {
    const check = value => { if (!value) throw Error('Invalid backup structure or inconsistent account data.'); };
    check(isRecord(input) && input.version === 1 && Array.isArray(input.data?.accounts) && isRecord(input.preferences));
    check(Object.keys(input.preferences).every(key => ['active','theme'].includes(key)));
    check(input.preferences.theme == null || ['light','dark'].includes(input.preferences.theme));
    check(input.preferences.active == null || input.preferences.active === '' || isUsername(input.preferences.active));
    const accounts = [], usedAccounts = new Set(), usedIds = new Set();
    for (const source of input.data.accounts) {
      check(isRecord(source) && isUsername(source.username) && !usedAccounts.has(source.username) &&
        typeof source.name === 'string' && Array.isArray(source.snapshots) && isRecord(source.marks));
      usedAccounts.add(source.username);
      const account = AccountRepository.create(source.username,source.name);
      for (const [username,mark] of Object.entries(source.marks)) {
        check(isUsername(username) && isRecord(mark));
        const flags = {};
        for (const key of Object.keys(mark)) {
          check(['reviewed','favorite','ignored','requestRemoved','requestReviewed'].includes(key) && typeof mark[key] === 'boolean');
          flags[key] = mark[key];
        }
        account.marks[username] = flags;
      }
      const dates = new Set();
      for (const s of source.snapshots) {
        check(isRecord(s) && typeof s.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(s.id) && !usedIds.has(s.id) &&
          Instagram.date(s.date) && !dates.has(s.date) && typeof s.imported === 'string' && Number.isFinite(Date.parse(s.imported)) &&
          (s.account === undefined || s.account === account.username));
        usedIds.add(s.id);
        dates.add(s.date);
        const clean = {id:s.id,date:s.date,imported:new Date(s.imported).toISOString(),account:account.username};
        const cleanRows = rows => {
          check(Array.isArray(rows));
          const unique = new Set();
          return rows.map(row => {
            check(isRecord(row) && isUsername(row.username) && !unique.has(row.username) &&
              (row.timestamp == null || isTimestamp(row.timestamp)));
            unique.add(row.username);
            const imageUrl = profileImageUrl(row.imageUrl);
            check(row.imageUrl === undefined || imageUrl);
            return {username:row.username,timestamp:row.timestamp ?? null,url:Instagram.url(row.username),...(imageUrl ? {imageUrl} : {})};
          });
        };
        clean.followers = cleanRows(s.followers);
        clean.following = cleanRows(s.following);
        if (s.connections !== undefined) {
          check(isRecord(s.connections));
          clean.connections = {};
          for (const [kind, rows] of Object.entries(s.connections)) {
            check(Object.hasOwn(connectionLists,kind));
            clean.connections[kind] = cleanRows(rows);
          }
        }
        clean.followerCount = clean.followers.length;
        clean.followingCount = clean.following.length;
        account.snapshots.push(clean);
      }
      account.snapshots.sort((a,b) => a.date.localeCompare(b.date));
      accounts.push(account);
    }
    return {data:{accounts},preferences:input.preferences};
  }
  return {csv,backup,restore};
})();
