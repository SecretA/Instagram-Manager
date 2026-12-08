import {loadWorkspace,main} from './core/state.js';
import {render} from './router.js';

try {
  document.documentElement.dataset.theme=localStorage.getItem('ifm.theme') || 'light';
  await loadWorkspace();
  document.querySelector('#menu').onclick=()=>document.body.classList.toggle('nav-open');
  window.addEventListener('hashchange',()=>{
    document.body.classList.remove('nav-open');
    render();
  });
  render();
} catch(error) {
  main.textContent='Unable to open local workspace. '+error.message;
}
