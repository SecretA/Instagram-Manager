import {sidebar} from './components/sidebar.js';
import {dashboard} from './views/dashboard-view.js';
import {followersRoutes} from './views/followers-view.js';
import {unfollowersRoutes} from './views/unfollowers-view.js';
import {importView} from './views/import-view.js';
import {settingsView} from './views/settings-view.js';
import {historyView} from './views/history-view.js';
import {analyticsView} from './views/analytics-view.js';

const routes=new Map([
  ['Dashboard',dashboard],['Analytics',analyticsView],['Settings',settingsView],
  ['Snapshot History',historyView],['Import Data',importView],
  ...followersRoutes,...unfollowersRoutes
]);
function currentRoute(){
  try { return decodeURIComponent(location.hash.slice(1)) || 'Dashboard' }
  catch { return 'Dashboard' }
}
export function navigate(label){
  if(currentRoute()===label) render();
  else location.hash=encodeURIComponent(label);
}
export function render(){
  const route=currentRoute();
  const label=routes.has(route)?route:'Dashboard';
  sidebar(label);
  document.querySelector('#crumb').textContent=label;
  routes.get(label)();
}
