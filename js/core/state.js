import {Store} from './database.js';
export let data={accounts:[]},account=null;
export const main=document.querySelector('main');
export function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
let writePending=false;
export async function persist(candidate=data){
  if(writePending) throw Error('A save is in progress. Try again when it finishes.');
  writePending=true;
  try { await Store.save(candidate) }
  finally { writePending=false }
}
let toastTimer;
export function toast(text){const el=document.querySelector('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3500)}

export function setAccount(selected) {
  account=selected || null;
  if(account) localStorage.setItem('ifm.active',account.username);
  else localStorage.removeItem('ifm.active');
}
export async function loadWorkspace() {
  data=await Store.load();
  setAccount(data.accounts.find(a=>a.username===localStorage.getItem('ifm.active')) || data.accounts[0]);
}
