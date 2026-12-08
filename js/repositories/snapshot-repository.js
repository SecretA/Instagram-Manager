import { Instagram } from '../core/constants.js';

export const SnapshotRepository = {
  add(account,date,parsed) {
    if (!Instagram.date(date)) throw Error('Choose a valid snapshot date.');
    if (account.snapshots.some(s => s.date === date)) throw Error('A snapshot already exists for this date.');
    const snapshot = {
      id:crypto.randomUUID(), account:account.username,date,imported:new Date().toISOString(),
      followers:parsed.followers, following:parsed.following,
      ...(parsed.connections ? {connections:parsed.connections} : {}),
      followerCount:parsed.followers.length,followingCount:parsed.following.length
    };
    account.snapshots.push(snapshot);
    account.snapshots.sort((a,b) => a.date.localeCompare(b.date));
    return snapshot;
  }
};
