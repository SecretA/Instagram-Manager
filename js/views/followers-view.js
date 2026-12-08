import {listView} from '../components/account-table.js';
export const followersRoutes = new Map([
  'Not Following Back','New Followers','Mutual Followers',"Followers I Don’t Follow Back",'All Followers','All Following','New Following','Accounts I Stopped Following','Favorites','Ignored Accounts'
].map(label => [label, () => listView(label)]));
