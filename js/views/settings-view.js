import {account, data, main, setAccount} from '../core/state.js';
import {navigate, render} from '../router.js';
import {ExportService} from '../services/export-service.js';
import {AccountRepository} from '../repositories/account-repository.js';
import {confirmAction} from '../components/modal.js';
import {q, heading, panel, options, handle, commit} from './view-helpers.js';

export function settingsView() {
  const currentUser = account?.username || '';
  const snapshots = account?.snapshots || [];
  main.innerHTML=heading('Settings', 'Manage your accounts, preferences, and local data.')+panel('Instagram accounts',`
    ${data.accounts.length?'<label>Active account<select id="accountSelect"></select></label>':''}
    <form id="addAccount"><div class="manage-fields"><label>Username<input required id="newUser" maxlength="30" placeholder="your.username"></label><label>Display name<input required id="newName" maxlength="100" placeholder="Account name"></label></div><button type="submit">Add account</button></form>`)+panel('Preferences',`<label>Appearance<select id="themeSelect">${options([['light','Light'],['dark','Dark']],document.documentElement.dataset.theme||'light')}</select></label>`)+panel('Account lists','<div class="manage-actions"><button id="favorites">Favorites</button><button id="ignored">Ignored accounts</button><button id="csv">Export followers CSV</button><button id="csvFollowing">Export following CSV</button></div>')+panel('Backup and restore','<div class="manage-actions"><button id="backup">Download JSON backup</button><label>Restore JSON backup<input type="file" id="restore" accept=".json"></label></div>')+panel('Local data','<div class="manage-actions">'+(account?'<button id="reset">Reset selected account</button><button id="delete">Delete selected account</button>':'')+'<button id="clear">Clear all application data</button></div><p class="manage-error" role="alert"></p>');
  const selector=q('#accountSelect');
  if(selector) for(const item of data.accounts){
    selector.add(new Option(item.name+' (@'+item.username+')',item.username,false,item===account));
  }
  handle('#addAccount','submit',()=> {
    const username=q('#newUser').value.trim().replace(/^@/,'').toLowerCase(), name=q('#newName').value.trim();
    if(!/^[a-z0-9._]{1,30}$/.test(username)||!name) throw Error('Enter a valid username and display name.');
    if(data.accounts.some(a=>a.username===username)) throw Error('This account already exists.');
    return commit([...data.accounts,AccountRepository.create(username,name)],username,'Account added');
  });
  handle('#accountSelect','change',e=>{setAccount(data.accounts.find(a=>a.username===e.target.value));render();});
  handle('#themeSelect','change',e=>{document.documentElement.dataset.theme=e.target.value;localStorage.setItem('ifm.theme',e.target.value);});
  handle('#favorites','click',()=>navigate('Favorites'));
  handle('#ignored','click',()=>navigate('Ignored Accounts'));
  for(const [id,key] of [['#csv','followers'],['#csvFollowing','following']]){
    handle(id,'click',()=>{if(!snapshots.length)throw Error('Import a snapshot first.');ExportService.csv(snapshots.at(-1)[key],currentUser+"-"+key+".csv");});
  }
  handle('#backup','click',()=>ExportService.backup(data,{theme:document.documentElement.dataset.theme||"light",active:currentUser}));
  handle('#restore','change',async e=>{
    if(!e.target.files[0])return;
    const input=e.currentTarget, owner=account;
    const restored=ExportService.restore(JSON.parse(await input.files[0].text()));
    if(!input.isConnected || owner!==account)return;
    if(!confirmAction('Replace all local accounts and snapshots with this backup?'))return;
    await commit(restored.data.accounts,restored.preferences.active,'Backup restored');
    if(['light','dark'].includes(restored.preferences?.theme)){document.documentElement.dataset.theme=restored.preferences.theme;localStorage.setItem('ifm.theme',restored.preferences.theme);render();}
  });
  handle('#reset','click',()=>confirmAction('Remove all snapshots and account marks for @'+currentUser+'?')&&commit(data.accounts.map(a=>a===account ? {...a,snapshots:[],marks:Object.create(null)} : a),currentUser,'Account reset'));
  handle('#delete','click',()=>confirmAction('Delete @'+currentUser+' and all its local data?')&&commit(data.accounts.filter(a=>a!==account),null,'Account deleted'));
  handle('#clear','click',async()=>{
    if(!confirmAction('Permanently erase all local accounts, snapshots and preferences?'))return;
    await commit([],null,'Application data cleared');
    for(const key of Object.keys(localStorage))if(key.startsWith('ifm.'))localStorage.removeItem(key);
    document.documentElement.dataset.theme='light';render();
  });
}
