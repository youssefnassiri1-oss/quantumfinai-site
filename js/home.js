
import {demo, withdrawals} from './config.js';
import {$, $$, store, panel, close, busy, fail, toast, methods, method,
  usd, icon, goTop, reduced, pause, sound, loadService} from './core.js';

const hero = $('.scene');
const root = document.documentElement;
const menu = $('#menu');
const menuState = open => {
  menu.ariaExpanded = String(open);
  $('#links').classList.toggle('open',open);
};
function motion() {
  const paused = pause.matches || store.get('qf_motion') === 'off';
  root.classList.toggle('paused',paused);
  const button = $('[data-motion]');
  button.textContent = paused ? 'Resume motion' : 'Pause motion';
  button.ariaPressed = String(paused);
  button.hidden = pause.matches;
}
motion();
pause.addEventListener('change',motion);
$('[data-motion]').onclick = () => {
  store.set('qf_motion', reduced() ? 'on' : 'off');
  motion();
};
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    hero.parentElement.classList.toggle('still', !entry.isIntersecting);
  }).observe(hero);
}
// Transform a single small layer on pointer movement. No continuous JS frame loop.
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const pilot = $('.pilot');
  const shift = (x,y) => {
    pilot.style.setProperty('--dx', x + 'px');
    pilot.style.setProperty('--dy', y + 'px');
  };
  $('.sky').onpointermove = e => {
    if (!reduced()) shift(18 * (e.clientX / innerWidth - .5), 14 * (e.clientY / innerHeight - .5));
  };
  $('.sky').onpointerleave = () => shift(0,0);
}
const amount = $('#amount'), slider = $('#slider');
function convert(value, fromSlider=false) {
  const points = Math.min(1000000, Math.max(0, Math.floor(Number(value) || 0)));
  if (fromSlider || amount.value !== '') amount.value = points;
  slider.max = String(Math.max(50000,points));
  slider.value = points;
  $('#conversion').value = usd(points);
}
amount.oninput = () => convert(amount.value);
slider.oninput = () => convert(slider.value,true);
$('#methods').innerHTML = methods.map(m =>
  `<button data-method="${m.code}" title="${m.label}" aria-label="Select ${m.label}">${icon(m.code)}</button>`
).join('');
let selected = 'paypal';
function selectMethod(code) {
  const m = method(code);
  if (!m) return;
  selected = code;
  $$('#methods button').forEach(b => b.ariaPressed = String(b.dataset.method === code));
  $('#method-note').innerHTML = `<strong>${m.label}</strong>${m.hint} ${m.gift ? 'Minimum 5,000 points.' : 'Check your dashboard for the current minimum.'}`;
}
selectMethod(selected);
if (!withdrawals) {
  $('#withdrawal-faq').textContent = 'Withdrawals are temporarily unavailable. These reward methods are shown for preview only.';
  $('#payments p').textContent = 'Preview your options and check the value of your points. Withdrawals are currently unavailable.';
}

const ART = {
  games:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7" width="19" height="10" rx="4.5"/><path d="M7.5 10v4M5.5 12h4M15.5 11.2h.01M17.6 13.2h.01"/></svg>',
  surveys:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="3.5" width="15" height="17" rx="2.6"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4"/></svg>',
  apps:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="3"/><path d="M10.5 5.5h3M11 18.5h2"/></svg>',
  coin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.4a3 3 0 0 0-5 2.1c0 1.6 1.4 2.4 2.5 2.4s2.5.8 2.5 2.4a3 3 0 0 1-5 2.1M12 7.2v9.6"/></svg>',
  star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8Z"/></svg>'
};
const artBox = key => `<span class="guide-art" aria-hidden="true">${ART[key] || ''}</span>`;
const ways = {
  games:['Play games', 'Pick a game and read its requirements before you install it. Complete the listed milestone within the time limit.'],
  surveys:['Take surveys','Choose a survey that fits your profile. Answer honestly and finish all qualifying questions. Some surveys have eligibility checks.'],
  apps:['Try apps','Choose an app you haven’t used before. Check the installation rules, required actions, and any costs before you start.']
};
const steps = [
  ['games','Pick an activity','Choose a survey, a game or an app in your dashboard. Read the partner’s requirements, costs and time limits.'],
  ['coin','Collect points','Complete the task. After the partner confirms it, your share appears in Activity. You receive 65% of the partner reward, rounded down to whole points.'],
  ['star','Choose a reward','Every 1,000 points is worth $1.00. When cashouts are available, select a method, check its minimum and send your request for manual review.']
];
function guide(index=0) {
  const [art,title,text] = steps[index];
  const box = panel('How it works',`<div class="guide">
    ${artBox(art)}<h3>${title}</h3><p>${text}</p></div>
    <div class="between"><div class="steps">${steps.map((s,i)=>`<button data-step="${i}" aria-label="${s[1]}" aria-pressed="${i===index}"></button>`).join('')}</div>
    ${index === 2 ? '<button class="btn small" data-auth="signup">Get started</button>' : `<button class="btn small" data-step="${index+1}">Next</button>`}</div>`);
  box.onclick = e => {
    const b = e.target.closest('[data-step]');
    if (b) guide(Number(b.dataset.step));
  };
}
async function enter(target = {}) {
  const [dashboard,service] = await Promise.all([import('./dashboard.js'),loadService()]);
  await dashboard.start(service,target);
}
async function account(mode,target={}) {
  if (!demo) {
    const auth = await import('./auth.js');
    return auth.account(mode, () => enter(target));
  }
  const isNew = mode === 'signup';
  const box = panel(isNew ? 'Create your account' : 'Welcome back',`
    <div class="demo-info"><strong>Demo mode</strong><p>Explore the dashboard with sample points. No real account, password or payment is needed.</p></div>
    <form>${isNew ? '<label>Display name<input name="display" maxlength="45" value="Alex" autocomplete="off" required></label>' : ''}
    <label>Demo account<input readonly value="alex@example.com" tabindex="-1"></label>
    <button class="btn" type="submit">${isNew ? 'Start demo' : 'Log in to demo'}</button></form>
    <p class="switch">${isNew ? 'Already a member?' : 'New here?'} <button class="link" data-auth="${isNew?'signin':'signup'}">${isNew?'Log in':'Sign up'}</button></p>`);
  $('form',box).onsubmit = e => {
    e.preventDefault();
    const display = e.currentTarget.elements.display?.value.trim();
    busy(e.submitter || $('button[type=submit]',box),async()=>{
      (await loadService()).login(display);
      await enter(target);
    });
  };
}
document.addEventListener('click', e => {
  const b = e.target.closest('a, button, summary');
  if (!menu.contains(e.target)) menuState(false);
  if (!b) return;
  if (!b.hasAttribute('data-sound')) sound('click');
  if (b === menu) return menuState(menu.ariaExpanded !== 'true');
  const d = b.dataset;
  if ('guide' in d) return guide();
  if (d.category) {
    const [title,description] = ways[d.category];
    panel(title,`<div class="guide">${artBox(d.category)}<p>${description}</p></div>
      <button class="btn full" data-auth="signup" data-filter="${d.category}">Explore ${d.category}</button>`);
  }
  if (d.auth) {
    const target = b.closest('#payments') ? {page:'cash', method:selected} : {category:d.filter};
    busy(b, () => account(d.auth, target));
  }
  if (d.method) {
    selectMethod(d.method);
    if (b.closest('.brands')) {
      $('#payments').scrollIntoView({block:'center'});
      $('#methods button[aria-pressed=true]').focus({preventScroll:true});
    }
  }
  if ('privacy' in d) busy(b,async()=> (await import('./privacy.js')).choices());
});
document.addEventListener('keydown',e => {
  if (e.key==='Escape' && menu.ariaExpanded==='true') {menuState(false);menu.focus();}
});
function restoreHome() {
  close();
  for (const id of ['guest','guest-tools','links']) $('#'+id).hidden=false;
  for (const id of ['dashboard','member-tools']) {
    $('#'+id).hidden=true;
    $('#'+id).replaceChildren();
  }
  document.body.classList.remove('member');
  history.replaceState(null,'',location.pathname);
  goTop();
}
window.addEventListener('qf:logout',restoreHome);
async function init() {
  const query = new URLSearchParams(location.search);
  if (!demo) {
    const ref = query.get('ref');
    if (ref && /^[A-Za-z0-9_-]{4,24}$/.test(ref)) store.set('qf_ref_code',ref.toUpperCase());
    if (navigator.globalPrivacyControl) {
      store.remove('qf_d');
      store.remove('qf_privacy');
    }
    const hash = new URLSearchParams(location.hash.slice(1));
    if (hash.get('type')==='recovery' || hash.has('error_code')) {
      history.replaceState(null,'',location.pathname);
      const auth = await import('./auth.js');
      return auth.recover(hash,enter);
    }
    if (query.has('verified')) {
      toast(query.get('verified')==='1'?'Email verified.':'This link is invalid or expired.');
      history.replaceState(null,'',location.pathname);
    }
    if (store.json('qf_s')?.a) return enter();
    if ('IntersectionObserver' in window) {
      const lazy = new IntersectionObserver(([entry])=>{
        if (!entry.isIntersecting) return;
        lazy.disconnect();
        import('./community.js').then(m => m.init()).catch(()=>{});
      },{rootMargin:'160px'});
      lazy.observe($('#earn'));
    }
  } else {
    let active=false;
    try {active=sessionStorage.getItem('qf_demo_active') === 'yes';} catch {}
    if (active) return enter();
  }
  if (location.hash === '#account') await account('signin');
}
init().catch(fail);



