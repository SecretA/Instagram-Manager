import {listView} from '../components/account-table.js';
export const unfollowersRoutes = new Map([
  'Lost Followers','Unfollowers'
].map(label => [label, () => listView(label)]));
