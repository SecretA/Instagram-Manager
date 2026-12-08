import {profileImageUrl} from '../utils/instagram-utils.js';
import {Instagram} from '../core/constants.js';
import {main,account,esc,persist,toast} from '../core/state.js';
import {navigate} from '../router.js';
import {ExportService} from '../services/export-service.js';
import {FollowerService} from '../services/follower-service.js';
export function listView(label, suppliedRows, missingFile = '') {
  const owner = account;
  const pendingRequests = label === 'Pending Follow Requests';
  const marks = owner?.marks || {};
  const mark = username => Object.hasOwn(marks, username) ? marks[username] : {};
  const historical = ['Unfollowers','Lost Followers'].includes(label);
  const changeList = ['New Followers','New Following','Accounts I Stopped Following'].includes(label);
  const markedView = ['Favorites','Ignored Accounts'].includes(label);
  const source = suppliedRows || (markedView
    ? Object.keys(marks).map(username => ({username}))
    : owner ? FollowerService.rows(owner, label) : []);
  const current = (owner?.snapshots || []).slice().sort((a,b) => a.date.localeCompare(b.date)).pop();
  const following = new Set(current?.following.map(row => row.username));
  const pageSizes = ['25','50','100'];
  const savedSize = localStorage.getItem('ifm.pageSize');
  const selectedSize = pageSizes.includes(savedSize) ? savedSize : pageSizes[0];
  const dateLabel = suppliedRows ? 'Date' : 'Follow date';
  let page = 1, filtered = [];
  const options = items => items.map(item => '<option>'+esc(item)+'</option>').join('');
  const chooser = (key,title,items) => '<label>'+title+'<select data-filter="'+key+'">'+options(items)+'</select></label>';
  main.innerHTML = '<section class="accounts-view"><h1>'+esc(label)+'</h1>'+
    (label==='Not Following Back' ? '<p>Accounts you follow that are absent from your latest follower list. Open a profile to manage following on Instagram.</p>' : '')+
    (historical ? '<p>Accounts first detected as missing between two snapshots. Deactivation, deletion, username changes, and incomplete exports can also explain a missing follower.</p>' : '')+
    '<div class="account-panel"><div class="account-controls"><label class="account-search">Search accounts<input type="search" data-filter="query" placeholder="Search username"></label>'+
    chooser('sort','Sort by',['Username A–Z','Username Z–A',dateLabel+' · newest',dateLabel+' · oldest',...(historical || changeList?['Detection date · newest','Detection date · oldest']:[])])+
    chooser('status','Status',['All accounts','Reviewed','Unreviewed','Favorites','Ignored accounts'])+
    (historical ? chooser('relation','Relationship',['All relationships','Still following them','No longer following them','Followed me again'])+
    chooser('period','Detected',['Any time','Today','Last 7 days','Last 30 days','Custom range'])+
    '<label hidden>From<input type="date" data-filter="from"></label><label hidden>Through<input type="date" data-filter="to"></label>':'')+
    '<label>Items per page<select data-filter="pageSize">'+pageSizes.map(size =>
      '<option'+(size===selectedSize?' selected':'')+'>'+size+'</option>').join('')+
    '</select></label></div><div class="account-summary"><strong aria-live="polite"></strong><button type="button" data-export>Export CSV</button></div><div data-results></div><div class="account-pagination"></div></div></section>';
  const panel = main.querySelector('.account-panel');
  const field = key => panel.querySelector('[data-filter="'+key+'"]');
  const value = key => field(key)?.value || '';
  const url = Instagram.url.bind(Instagram);
  const time = val => {
    if (val == null || val === '') return NaN;
    if (typeof val === 'number') return val < 1e12 ? val*1000 : val;
    return Date.parse(val.length===10 ? val+'T12:00:00' : val);
  };
  const dateText = val => Number.isFinite(time(val)) ? new Date(time(val)).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}) : 'Unavailable';
  const day = offset => {
    const date = new Date();
    date.setDate(date.getDate()-offset);
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  };
  function update() {
    const period = value('period');
    const from = period === 'Custom range' ? value('from') : (period==='Today'?day(0):period==='Last 7 days'?day(6):period==='Last 30 days'?day(29):'');
    const to = period==='Custom range'?value('to'):from?day(0):'';
    if(historical) for(const key of ['from','to']) field(key).parentElement.hidden = period!=='Custom range';
    const search = value('query').trim().replace(/^@/,'').toLowerCase();
    const status = value('status'), relation = value('relation');
    filtered = source.filter(row => {
      const flags = mark(row.username);
      if (!row.username.includes(search) || (label==='Favorites' && !flags.favorite) || (label==='Ignored Accounts' && !flags.ignored)) return false;
      if ((status==='Reviewed' && !flags.reviewed) || (status==='Unreviewed' && flags.reviewed) || (status==='Favorites' && !flags.favorite) || (status==='Ignored accounts' && !flags.ignored)) return false;
      if ((relation==='Still following them' && !following.has(row.username)) || (relation==='No longer following them' && following.has(row.username)) || (relation==='Followed me again' && !row.returned)) return false;
      const detected = row.lostDate?.slice(0,10);
      return (!from || detected>=from) && (!to || detected<=to);
    });
    const sort = value('sort');
    filtered.sort((a,b) => {
      if(sort.startsWith('Username')) return a.username.localeCompare(b.username)*(sort.endsWith('Z–A')?-1:1);
      const key = sort.startsWith('Detection')?'lostDate':'timestamp';
      const left = time(a[key] ?? (changeList && key==='lostDate' ? current?.date : null));
      const right = time(b[key] ?? (changeList && key==='lostDate' ? current?.date : null));
      if(Number.isNaN(left) || Number.isNaN(right)) return Number.isNaN(left)-Number.isNaN(right);
      return (left-right)*(sort.endsWith('newest')?-1:1) || a.username.localeCompare(b.username);
    });
    drawPage();
  }
  function drawPage() {
    const pageSize = Number(value('pageSize'));
    page = Math.max(1,Math.min(page,Math.ceil(filtered.length/pageSize)));
    panel.querySelector('strong').textContent = filtered.length.toLocaleString()+' '+(historical?'detections':'accounts');
    const first = (page-1)*pageSize;
    panel.querySelector('[data-results]').innerHTML = filtered.slice(first,first+pageSize).map((row,i) => {
      const u = esc(row.username), flags = mark(row.username);
      const image = profileImageUrl(row.imageUrl);
      const avatar = '<span class="account-avatar" aria-hidden="true">'+u.slice(0,1).toUpperCase()+
        (image ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="'+esc(image)+'">' : '')+'</span>';
      const action = (key,title,pressed) => '<button type="button" data-act="'+key+'"'+(typeof pressed==='boolean'?' aria-pressed="'+pressed+'"':'')+'>'+title+'</button>';
      return '<article class="account-row" data-index="'+(first+i)+'"><div class="account-identity">'+avatar+'<div><a href="'+url(row.username)+'" target="_blank" rel="noopener noreferrer">@'+u+'</a><small>'+dateLabel+' · '+dateText(row.timestamp)+'</small></div></div>'+
      (changeList?'<small>Detected · '+dateText(current?.date)+'</small>':'')+
      (historical?'<div class="account-detection"><span>Last seen · '+dateText(row.lastSeen)+'</span><span>Detected missing · '+dateText(row.lostDate)+'</span><span>'+(following.has(row.username)?'Still following':'No longer following')+' · '+(row.returned?'Followed again':'No return detected')+'</span></div>':'')+
      '<div class="account-actions"><a class="profile-action" href="'+url(row.username)+'" target="_blank" rel="noopener noreferrer">Open profile ↗</a>'+
      (pendingRequests ? '<button type="button" data-act="requestRemoved" aria-label="Mark request removed for @'+u+'"'+(flags.requestRemoved?' disabled':'')+'>Mark request removed</button>' : '')+
      '<details><summary aria-label="Actions for '+u+'">Actions</summary><div>'+
      action('reviewed',flags.reviewed?'Mark unreviewed':'Mark reviewed',!!flags.reviewed)+action('favorite',flags.favorite?'Remove favorite':'Add to favorites',!!flags.favorite)+action('ignored',flags.ignored?'Unignore account':'Ignore account',!!flags.ignored)+action('copy','Copy username')+action('link','Copy profile URL')+'</div></details></div>'+
      '<small class="account-flags">'+[flags.reviewed?'Reviewed':'Unreviewed',flags.favorite?'Favorite':'',flags.ignored?'Ignored':'',pendingRequests && flags.requestRemoved?'Request removed':''].filter(Boolean).join(' · ')+'</small></article>';
    }).join('') || '<div class="list-empty"><h3>'+(!current && !markedView?'No snapshot yet':missingFile?'File missing from latest snapshot':'No matching accounts')+'</h3><p>'+(!current && !markedView?'Import followers and following to populate this list.':historical && (owner?.snapshots.length || 0)<2?'A second snapshot makes change detection possible.':esc(missingFile || 'Accounts matching your selection will appear here.'))+'</p>'+(!current && !markedView?'<button data-import>Import data</button>':'')+'</div>';
    const pages = Math.max(1,Math.ceil(filtered.length/pageSize));
    panel.querySelector('.account-pagination').innerHTML = '<button data-prev '+(page===1?'disabled':'')+'>Previous</button><span>Page '+page+' of '+pages+'</span><button data-next '+(page===pages?'disabled':'')+'>Next</button>';
  }
  panel.addEventListener('load', event => {
    if (event.target.matches('.account-avatar img')) event.target.classList.add('loaded');
  }, true);
  let searchTimer;
  panel.oninput = event => {
    if (!event.target.matches('[data-filter]')) return;
    if (event.target===field('pageSize')) localStorage.setItem('ifm.pageSize',event.target.value);
    page=1;
    clearTimeout(searchTimer);
    if(event.target===field('query')) searchTimer=setTimeout(()=>{if(panel.isConnected) update()},150);
    else update();
  };
  panel.onclick = async event => {
    const button = event.target.closest('button');
    if(!button) return;
    if(button.hasAttribute('data-import')) return navigate('Import Data');
    if(button.hasAttribute('data-prev')) {page--;return drawPage();}
    if(button.hasAttribute('data-next')) {page++;return drawPage();}
    if(button.hasAttribute('data-export')) {
      ExportService.csv(filtered.map(row => ({...row,...mark(row.username)})),
        (owner?.username || 'accounts')+'-'+label+'.csv');
      return;
    }
    const key=button.dataset.act;
    if(!key) return;
    const username=filtered[Number(button.closest('[data-index]').dataset.index)].username;
    try {
      if(key==='copy' || key==='link') {
        const content=key==='copy'?username:url(username);
        if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(content);
        else {const input=document.createElement('textarea');input.value=content;panel.append(input);input.select();const ok=document.execCommand('copy');input.remove();if(!ok) throw Error('Clipboard is unavailable.');}
        return toast('Copied to clipboard');
      }
      const old=Object.hasOwn(marks,username)?marks[username]:null;
      const updated = key === 'requestRemoved'
        ? {...old, reviewed:true, requestRemoved:true}
        : {...old, [key]:!old?.[key]};
      Object.defineProperty(marks,username,{value:updated,enumerable:true,writable:true,configurable:true});
      owner.marks=marks;
      panel.inert=true;
      try {await persist();} catch(error) {if(old) marks[username]=old;else delete marks[username];throw error;} finally {panel.inert=false;}
      update();toast('Account updated');
    } catch(error) {toast(error.message);}
  };
  update();
}
