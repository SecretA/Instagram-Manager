import {account, data, main, esc} from '../core/state.js';
import {AccountRepository} from '../repositories/account-repository.js';
import {SnapshotRepository} from '../repositories/snapshot-repository.js';
import {ImportService} from '../services/import-service.js';
import {confirmAction} from '../components/modal.js';
import {q, heading, panel, handle, commit} from './view-helpers.js';

export function importView() {
  const currentUser = account?.username || '';
  const localDate = new Date();
  localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
  const today = localDate.toISOString().slice(0,10);
  main.innerHTML=heading('Import Data', 'Create a snapshot from your Instagram export.')+panel('Import a snapshot',`
    <form id="importForm"><div class="manage-fields"><label>Instagram username<input id="importUser" maxlength="30" required value="${esc(currentUser)}" placeholder="your.username"></label>
    <label>Snapshot date<input id="importDate" type="date" required max="${today}" value="${today}"></label></div>
    <label class="upload-area" id="dropzone"><strong>Drop your JSON or HTML files here</strong><span>Choose all files from the same followers_and_following folder.</span><input id="importFiles" multiple type="file" accept=".json,.html,application/json,text/html"></label>
    <p id="fileStatus" aria-live="polite"></p><button type="button" id="clearFiles" hidden>Clear selected files</button><label class="manage-check"><input type="checkbox" required> I included all follower files and the following file from one All Time export.</label>
    <p>Missing files can make accounts appear to have unfollowed you.</p><p class="manage-error" role="alert"></p>
    <button type="submit" class="primary">Create snapshot</button></form>`)+panel('Download your Instagram data',`<ol><li>Open Instagram settings and go to Meta Accounts Center.</li><li>Under Your information and permissions, open Export your information and create an export.</li><li>Choose your Instagram profile and export to your device.</li><li>Customize information and select Followers and Following under Connections.</li><li>Choose JSON or HTML format and the All Time date range, then start the export.</li><li>Download and unzip the archive. Select all files in its followers_and_following folder. The following file and all follower parts are required. Other connection files populate their own screens.</li></ol>`);
  let files=[];
  const select = incoming => {
    const merged = new Map(files.map(f=>[f.name,f]));
    for(const f of incoming) merged.set(f.name,f);
    files=[...merged.values()];
    q('#fileStatus').textContent=files.map(f=>f.name).join(', ');
    q('#clearFiles').hidden = files.length === 0;
  };
  q('#clearFiles').onclick = () => {
    files = [];
    q('#importFiles').value = '';
    select([]);
  };
  q('#importFiles').onchange=e=>select(e.target.files);
  q('#dropzone').ondragover=e=>e.preventDefault();
  q('#dropzone').ondrop=e=>{e.preventDefault();select(e.dataTransfer.files);};
  handle('#importForm','submit', async ()=>{
    const username=q('#importUser').value.trim().replace(/^@/,'').toLowerCase();
    const date=q('#importDate').value;
    if(!/^[a-z0-9._]{1,30}$/.test(username)) throw Error('Enter a valid Instagram username.');
    q('#fileStatus').textContent='Reading export files…';
    const form=q('#importForm'), owner=account;
    let parsed;
    try { parsed=await ImportService.parse(files); }
    finally { if(form.isConnected) q('#fileStatus').textContent=files.map(f=>f.name).join(', '); }
    if (!form.isConnected || owner !== account) return;
    const existing=data.accounts.find(a=>a.username===username);
    const index = rows => new Map(rows.map(row => [row.username,row.timestamp ?? null]));
    const followerIndex = index(parsed.followers), followingIndex = index(parsed.following);
    const same = (rows, map) => rows.length === map.size && rows.every(row =>
      map.has(row.username) && map.get(row.username) === (row.timestamp ?? null));
    const match = existing?.snapshots.find(snapshot => snapshot.date !== date &&
      same(snapshot.followers, followerIndex) && same(snapshot.following, followingIndex));
    if (match && !confirmAction('These lists match the '+match.date+' snapshot. Save this as a separate observation for '+date+'?')) return;
    const target = existing ? {...existing, snapshots: [...existing.snapshots]} : AccountRepository.create(username,username);
    SnapshotRepository.add(target,date,parsed);
    const accounts = existing ? data.accounts.map(a=>a===existing ? target : a) : [...data.accounts,target];
    await commit(accounts, username, 'Snapshot saved', 'Snapshot History');
  });
}
