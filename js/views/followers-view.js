import {connectionLists} from '../core/connection-lists.js';
import {account} from '../core/state.js';
import {listView} from '../components/account-table.js';
export const followersRoutes = new Map([
  'Not Following Back','New Followers','Mutual Followers',"Followers I Don’t Follow Back",'All Followers','All Following','New Following','Accounts I Stopped Following','Favorites','Ignored Accounts'
].map(label => [label, () => listView(label)]));
for (const [kind,label] of Object.entries(connectionLists)) {
  followersRoutes.set(label, () => {
    const rows = account?.snapshots.at(-1)?.connections?.[kind];
    listView(label, rows || [], rows === undefined ? 'Include this connection file when importing your next snapshot.' : '');
  });
}
