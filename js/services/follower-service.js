export const FollowerService = (() => {
  const names = rows => new Set(rows.map(r => r.username));
  function difference(left,right) {
    const other = names(right);
    return left.filter(r => !other.has(r.username));
  }
  function events(snapshots) {
    const pending = new Map(), history = [];
    for (let i = 1; i < snapshots.length; i++) {
      const previous = snapshots[i-1], current = snapshots[i];
      for (const {username} of current.followers) {
        if (pending.has(username)) {
          pending.get(username).returned = current.date;
          pending.delete(username);
        }
      }
      for (const row of difference(previous.followers,current.followers)) {
        const event = {...row,lastSeen:previous.date,lostDate:current.date,returned:null};
        history.push(event);
        pending.set(row.username,event);
      }
    }
    const following = names(snapshots.at(-1)?.following || []);
    return history.reverse().map(r => ({...r,stillFollowing:following.has(r.username)}));
  }
  function rows(account,category) {
    const snapshots = account?.snapshots || [];
    const current = snapshots.at(-1), prev = snapshots.at(-2);
    if (!current) return [];
    const {followers,following} = current;
    category = category.toLowerCase().replace(/[’']/g,'').replaceAll(' ','-');
    switch(category) {
      case 'all-followers': case 'followers': return followers;
      case 'all-following': case 'following': return following;
      case 'accounts-not-following-me-back': case 'not-following-back': return difference(following,followers);
      case 'followers-i-dont-follow-back': case 'dont-follow-back': return difference(followers,following);
      case 'mutual-followers': case 'mutual': {
        const followed = names(following);
        return followers.filter(r => followed.has(r.username));
      }
      case 'new-followers': return prev ? difference(followers,prev.followers) : [];
      case 'lost-followers': return prev ? events(snapshots.slice(-2)) : [];
      case 'new-following': return prev ? difference(following,prev.following) : [];
      case 'accounts-i-stopped-following': case 'stopped-following': return prev ? difference(prev.following,following) : [];
      case 'unfollowers': return events(snapshots);
      default: return [];
    }
  }
  return {difference,rows};
})();
