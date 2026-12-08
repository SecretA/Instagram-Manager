import {main,account} from '../core/state.js';
import {navigate} from '../router.js';
import {AnalyticsService} from '../services/analytics-service.js';
import {FollowerService} from '../services/follower-service.js';
import {dashboardMarkup} from '../components/dashboard.js';
export function dashboard(){
 const series=account?AnalyticsService.series(account):[], latest=series.at(-1),fmt=n=>n==null?'—':n.toLocaleString(),n=latest?.followers,m=latest?.following,u=latest?.mutual;
 const stats=[['Total followers',n,'All Followers','users'],['Total following',m,'All Following','plus'],['Mutual followers',u,'Mutual Followers','users'],['Not following back',latest?m-u:null,'Not Following Back','minus']];
 const more=[['New following',series.length>1?FollowerService.rows(account,'new-following').length:null,'New Following'],['Accounts I stopped following',series.length>1?FollowerService.rows(account,'stopped-following').length:null,'Accounts I Stopped Following'],["Followers I don’t follow back",latest?n-u:null,"Followers I Don’t Follow Back"],['Lost followers',latest?.lost,'Lost Followers'],['New followers',latest?.gained,'New Followers'],['Follower-to-following ratio',latest?.ratio?.toFixed(2),'Analytics'],['Net follower growth',latest?.net,'Analytics'],['Last import',account?.snapshots?.map(s=>s.imported).sort().at(-1)?.slice(0,10),'Snapshot History']];
 main.innerHTML=dashboardMarkup({stats,more,latest,n,u,fmt,series});
 main.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>navigate(button.dataset.go));
}
