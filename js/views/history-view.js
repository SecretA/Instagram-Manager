import {account, data, main, esc} from '../core/state.js';
import {navigate} from '../router.js';
import {FollowerService} from '../services/follower-service.js';
import {listView} from '../components/account-table.js';
import {confirmAction} from '../components/modal.js';
import {q, heading, panel, options, handle, commit} from './view-helpers.js';

export function historyView() {
  const snapshots = account?.snapshots || [];
  const opts=snapshots.map((s,i)=>[String(i),s.date]);
  main.innerHTML=heading('Snapshot History', 'Compare exports and inspect changes between snapshot dates.')+panel('Saved snapshots',snapshots.length?
    '<div class="manage-scroll"><table><thead><tr><th>Snapshot date</th><th>Imported</th><th>Followers</th><th>Following</th><th></th></tr></thead><tbody>'+snapshots.map((s,i)=>'<tr><td>'+esc(s.date)+'</td><td>'+esc(new Date(s.imported).toLocaleDateString())+'</td><td>'+s.followers.length+'</td><td>'+s.following.length+'</td><td><button data-remove="'+i+'">Delete</button></td></tr>').reverse().join('')+'</tbody></table></div><button id="growthLink">View follower growth</button>':'<p>No snapshots yet. Your first import establishes a baseline.</p><button id="firstImport">Import data</button>')+panel('Compare snapshots',snapshots.length<2?'<p>Add two snapshots to compare gained and lost followers.</p>':
    '<div class="manage-fields"><label>From<select id="older">'+options(opts,String(snapshots.length-2))+'</select></label><label>To<select id="newer">'+options(opts,String(snapshots.length-1))+'</select></label></div><div id="comparison"></div>')+'<p class="manage-error" role="alert"></p>';
  handle('#firstImport','click',()=>navigate('Import Data'));
  handle('#growthLink','click',()=>navigate('Analytics'));
  for(const button of main.querySelectorAll('[data-remove]')){
    handle('[data-remove="'+button.dataset.remove+'"]','click',()=>{
      const snap=snapshots[Number(button.dataset.remove)];
      if(confirmAction('Delete the '+snap.date+' snapshot and recalculate history?')){
        const updated = {...account,snapshots:account.snapshots.filter(s=>s.id!==snap.id)};
        return commit(data.accounts.map(a=>a===account?updated:a), account.username, 'Snapshot deleted');
      }
    });
  }
  if(snapshots.length>=2){
    const compare=()=>{
      const a=snapshots[q('#older').value],b=snapshots[q('#newer').value];
      const result=q('#comparison');
      if(a.date>=b.date){result.textContent='Choose an end date after the start date.';return;}
      const groups=[['Gained followers',FollowerService.difference(b.followers,a.followers)],['Lost followers',FollowerService.difference(a.followers,b.followers)]];
      result.innerHTML='<div class="manage-actions">'+groups.map(([title,rows],i)=>'<button data-compare="'+i+'">'+title+' · '+rows.length+'</button>').join('')+'</div>';
      for (const button of result.querySelectorAll('button')) {
        button.onclick = () => {
          listView(...groups[button.dataset.compare]);
          const back = document.createElement('button');
          back.textContent = '← Snapshot history';
          back.onclick = historyView;
          main.prepend(back);
        };
      }
    };
    q('#older').onchange=compare;q('#newer').onchange=compare;compare();
  }
}
