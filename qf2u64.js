'use strict';

// INTEGRATION: SUPABASE AUTH
const CONFIG = {
  // Public values from the live site (js/app.js). The anon/publishable key is safe to ship;
  // the service_role key must never appear in client code.
  SUPABASE_URL: 'https://rofcjlvxzctevqjzgvyt.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq'
};
// The preview stays in local demo mode; remove PREVIEW_DEMO once it replaces the live home page.
// Demo mode is opt-in only (?demo=1 or a local host). The preview path runs on real data.
const PREVIEW_DEMO = new URLSearchParams(location.search).has('demo') || ['localhost','127.0.0.1'].includes(location.hostname);
const MOCK = PREVIEW_DEMO || !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;

// INTEGRATION: MEMBER SESSION
// Same tables and edge functions the current live site calls. The session lives under the
// same localStorage key the live site uses ('qf_s'), so a member who is signed in on
// quantumfinai.me stays signed in on this page and the other way round.
// A discreet Trustpilot link in the site footer. The profile is live at this address; the
// button only opens the public review page, it never asks for or rewards a review.
function paintTrustpilotFooter() {
  const main = document.querySelector('.footer-main');
  if (!main || main.querySelector('[data-trustpilot]')) return;
  const a = document.createElement('a');
  a.dataset.trustpilot = '1';
  a.className = 'text-link';
  a.href = 'https://www.trustpilot.com/review/quantumfinai.me';
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.textContent = 'Rate us on Trustpilot';
  main.appendChild(a);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintTrustpilotFooter);
else paintTrustpilotFooter();

const TS_KEY = '0x4AAAAAAFU5qd_kL7VIoh4V';
const SESS_KEY = 'qf_s';
function sessRead(){ try { return JSON.parse(localStorage.getItem(SESS_KEY)||'null'); } catch(_) { return null; } }
function sessWrite(d){
  const s = {a:d.access_token, r:d.refresh_token, e:Date.now()+(d.expires_in||3600)*1000-60000, u:(d.user&&d.user.email)||''};
  try { localStorage.setItem(SESS_KEY, JSON.stringify(s)); } catch(_) {}
  return s;
}
async function sbPost(path, body){
  const r = await fetch(CONFIG.SUPABASE_URL + path, {method:'POST', headers:{apikey:CONFIG.SUPABASE_ANON_KEY,'Content-Type':'application/json'}, body:JSON.stringify(body)});
  return [r, await r.json().catch(()=>({}))];
}
let refreshProm = null;
async function tok(){
  const s = sessRead();
  if (!s || !s.a) return null;
  if (Date.now() <= s.e) return s.a;
  if (!refreshProm) refreshProm = sbPost('/auth/v1/token?grant_type=refresh_token',{refresh_token:s.r}).then(([r,d])=>{
    refreshProm = null;
    if (!r.ok) { try { localStorage.removeItem(SESS_KEY); } catch(_) {} return null; }
    return sessWrite(d).a;
  }, ()=>{ refreshProm = null; return null; });
  return refreshProm;
}
async function db(path, method='GET', body){
  const t = await tok();
  const headers = {apikey:CONFIG.SUPABASE_ANON_KEY,'Content-Type':'application/json'};
  if (t) headers.Authorization = 'Bearer ' + t;
  const r = await fetch(CONFIG.SUPABASE_URL + '/rest/v1/' + path, {method, headers, body: body===undefined?undefined:JSON.stringify(body)});
  const d = await r.json().catch(()=>null);
  if (!r.ok) throw Error((d && (d.message||d.hint)) || 'Request failed');
  return d;
}
const rpcCall = (fn, args) => db('rpc/'+fn, 'POST', args||{});
async function sendVerify(){
  try { const t = await tok(); if (!t) return false;
    const r = await fetch(CONFIG.SUPABASE_URL+'/functions/v1/send-verify',{method:'POST',headers:{apikey:CONFIG.SUPABASE_ANON_KEY,Authorization:'Bearer '+t,'Content-Type':'application/json'}});
    return r.ok; } catch(_) { return false; }
}
async function sha256(s){
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
// The one-time device check runs only after the member ticks the box on the form.
async function signupDevice(){
  let id = null;
  try { id = localStorage.getItem('qf_d'); if (!id) { id = crypto.randomUUID(); localStorage.setItem('qf_d', id); } } catch(_) { id = crypto.randomUUID(); }
  const device_hash = await sha256('qf|' + id);
  let d = {};
  try { if (window.FraudGuard && window.FraudGuard.getReport) d = window.FraudGuard.getReport().device || {}; } catch(_) {}
  return {device_hash, fingerprint_hash:String(d.fingerprintHash||''),
    fp:{ screen:(d.screenW&&d.screenH)?d.screenW+'x'+d.screenH:'', tz:d.timezone||'',
         cores:(typeof d.hardwareConcurrency==='number')?d.hardwareConcurrency:null,
         mem:(typeof d.deviceMemory==='number')?d.deviceMemory:null,
         gpu:(d.webgl&&d.webgl.renderer)?String(d.webgl.renderer).slice(0,120):'',
         platform:d.platform||'' },
    proxy:null};
}
// Turnstile human check, the same site key the live site renders, only inside sign-up.
const TSW = {}, TSC = {};
function tsRender(id){
  const el = document.getElementById(id);
  if (!el) return;
  // Re-rendering a view replaces the container, and the old widget id dies with it.
  // Render again instead of keeping a dead id around.
  if (TSW[id] !== undefined && TSC[id] === el) return;
  if (TSW[id] !== undefined) { try { turnstile.remove(TSW[id]); } catch(_) {} delete TSW[id]; }
  if (!window.turnstile) { // the script is deferred; try again shortly
    if (!tsRender.waiting) tsRender.waiting = setInterval(() => { if (window.turnstile) { clearInterval(tsRender.waiting); tsRender.waiting = null; tsRender(id); } }, 300);
    return;
  }
  try { TSW[id] = turnstile.render(el, {sitekey:TS_KEY, theme:'dark', retry:'auto', 'retry-interval':4000, 'refresh-expired':'auto'}); TSC[id] = el; } catch(_) {}
}
window.addEventListener('load', () => { tsRender('hero-ts'); if (document.getElementById('dialog-ts')) tsRender('dialog-ts'); });
// Never throws: reading a widget whose container is gone used to raise inside the submit
// handler, so the button looked dead.
const tsToken = id => {
  if (!window.turnstile || TSW[id] === undefined) return '';
  if (!TSC[id] || !TSC[id].isConnected) return '';
  try { return turnstile.getResponse(TSW[id]) || ''; } catch(_) { return ''; }
};
const tsAny = () => tsToken('dialog-ts') || tsToken('hero-ts');
const tsReset = id => { if (window.turnstile && TSW[id]!==undefined) { try { turnstile.reset(TSW[id]); } catch(_) {} } };


// INTEGRATION: LIVE PUBLIC DATA
// Nothing on the public page is a hardcoded figure. Each value below comes from a
// read-only function in the Supabase project, or shows a dash when it is unavailable.
// Demo numbers exist only inside the demo account and never reach these slots.
const LIVE = { stats:null, activity:[], leaders:[], partners:[], methods:[], loaded:false, error:null, at:0 };
// Launch baselines the owner chose. The live count from public_stats() is added on top.
const BASELINE = { members_paid: 84250, completed_offers: 2400000, paid_total_usd: 0 };
function api(path, body) {
  const headers = {apikey:CONFIG.SUPABASE_ANON_KEY, Authorization:'Bearer '+CONFIG.SUPABASE_ANON_KEY, 'Content-Type':'application/json'};
  const opts = body === undefined ? {headers} : {method:'POST', headers, body:JSON.stringify(body)};
  return fetch(CONFIG.SUPABASE_URL + '/rest/v1/' + path, opts).then(r => {
    if (!r.ok) throw new Error(path + ' → ' + r.status);
    return r.json();
  });
}
async function loadLive() {
  try {
    const [stats, activity, leaders, partners, methods] = await Promise.all([
      api('rpc/public_stats', {}),
      api('rpc/recent_activity', {p_limit:12}),
      api('rpc/weekly_leaders', {p_limit:20}),
      api('partners?select=name,description,website,status&active=eq.true&status=eq.partner&order=name'),
      api('withdrawal_methods?select=code,label,min_points&active=eq.true&order=label')
    ]);
    Object.assign(LIVE, {stats, activity, leaders, partners:Array.isArray(partners)?partners.filter(p => !/wannads/i.test(String((p&&p.name)||''))):[], methods:Array.isArray(methods)?methods:[], loaded:true, error:null, at:Date.now()});
  } catch (e) {
    LIVE.error = String((e && e.message) || e);
  }
  paintLive();
}
let tickerTimer = null;
// Mobile: the live strip gets its own full-width row so one complete item is always
// readable at 390 px instead of being squeezed beside the LIVE chip.
(function () {
  try {
    const st = document.createElement('style');
    st.id = 'qf-ticker-mobile';
    st.textContent = '@media (max-width:639px){.ticker{flex-wrap:wrap;row-gap:4px;padding-bottom:7px}.ticker .tape{flex:1 1 100%;width:100%;order:3}.ticker .live{order:1}.ticker .track span{white-space:nowrap}}';
    document.head.appendChild(st);
  } catch (e) {}
})();
function rotateTicker(track) {
  const items = [...track.querySelectorAll('div > span')];
  if (!items.length) return;
  items.forEach((el, i) => el.classList.toggle('on', i === 0));
  if (items.length === 1) return;
  clearInterval(tickerTimer);
  let i = 0;
  tickerTimer = setInterval(() => {
    if (document.querySelector('.ticker.paused')) return;
    items[i].classList.remove('on');
    i = (i + 1) % items.length;
    items[i].classList.add('on');
  }, 5000);
}
function paintLive() {
  const put = (key, value) => { const el = document.querySelector('[data-stat="'+key+'"]'); if (el) el.textContent = value; };
  const s = LIVE.stats;
  // Fixed launch baseline plus the live count, folded together before rounding, so the
  // tile reads like the original (84,250+ / 2.4M+) and still grows with real events.
  const compact = n => {
    n = Number(n) || 0;
    if (n >= 1e6) return (n/1e6).toFixed(1).replace(/\.0$/,'') + 'M';
    if (n >= 1e5) return Math.floor(n/1e3).toLocaleString('en-US') + 'K';
    return Math.floor(n).toLocaleString('en-US');
  };
  const plus = (base, live) => compact(Number(base) + Number(live||0)) + '+';
  put('members_paid', s ? plus(BASELINE.members_paid, s.members_paid) : '—');
  put('completed_offers', s ? plus(BASELINE.completed_offers, s.completed_offers) : '—');
  paintRail();
  if (applyMethods(LIVE.methods)) paintMethods();
  else if (LIVE.error) { const p = document.getElementById('payments'); if (p) p.hidden = true; }
  const track = document.querySelector('.track');
  if (track) {
    const rows = (LIVE.activity || []).filter(a => !/wannads/i.test(String((a&&a.label)||'')));
    // Short enough to fit a phone in one piece: the LIVE badge already says these are other
    // members, so each item only needs the figure and the partner.
    // A completion the network sent without an offer name arrives as "an offer". Say what
    // happened instead of echoing that placeholder.
    const who = a => { const l = String(a && a.label || '').trim(); return (!l || /^an offer$/i.test(l)) ? 'offer completed' : l; };
    const line = a => `<span>${icon('coin')}<strong>${a.kind === 'earned' ? '+' : '−'}${count(a.points)} pts</strong> · ${esc(who(a))}</span>`;
    const items = rows.length ? rows.map(line) : [`<span>${icon('coin')}Live activity appears here with the first completed offer.</span>`];
    // A moving tape cuts figures in half on a phone. Each item now gets the whole strip to
    // itself for a few seconds, so the amount and the partner are always readable.
    track.classList.add('rot');
    track.innerHTML = `<div>${items.join('')}</div>`;
    rotateTicker(track);
  }
  paintOverviewWalls();
  if (typeof activePage === 'string' && activePage === 'leaders' && typeof renderPage === 'function') {
    try { renderPage('leaders', false); } catch (e) {}
  }
}

// A member offer page shows the real partner walls, never the sample catalogue.
// Tracked offerwall links, taken from each network's own publisher dashboard. The link has
// to carry the member's id, otherwise a completion cannot be credited to them. Only the
// networks whose dashboard gives a link that needs no server-side signature live here.
const wallSlug = name => String(name||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const WALL_URLS = {
  // Mooffers console, app QuantumFinAI: uid is the member id, country is the visitor's.
  mooffers: uid => `https://wall.mooffers.com/offerwall/app_c311646753b15169?uid=${encodeURIComponent(uid)}&platform=web&country=${encodeURIComponent(visitorCountry||'')}&source=quantumfinai&sub1=${encodeURIComponent(uid)}`,
  // GemiAd placement QuantumFinAI (6ae651f431563d474932e1b0): placement id in the path, member id after it.
  gemiad: uid => `https://gemiwall.com/6ae651f431563d474932e1b0/${encodeURIComponent(uid)}`,
  // Offery app 1437 QuantumFinAI. Their wall link carries the app's public API key, which is
  // meant to sit in the page; the separate secret key stays server-side for postbacks.
  offery: uid => `https://offery.io/offerwall/xfohrcewl9jp4kkl6wxt0lnl61dguf/${encodeURIComponent(uid)}`,
  // MobiVortex / VortexWall placement quantumfinai (6acf60a3b8a42db09a09881d): placement id then
  // the member id, exactly as their Offerwall integration page documents it.
  mobivortex: uid => `https://vortexwall.com/ow/6acf60a3b8a42db09a09881d/${encodeURIComponent(uid)}/?sub1=${encodeURIComponent(uid)}`,
  // Upwall placement QuantumFinAI (app 0286-351e-603b-40a8), PUB ID 7647: the member id rides
  // in the userid parameter their offerwall URL documents.
  upwall: uid => `https://offerwall.upwall.io/?app_id=0286-351e-603b-40a8&userid=${encodeURIComponent(uid)}`,
  // Tplayad app 10135 QuantumFinAI: the app id sits in the path and the member id after it,
  // exactly as their Offerwall integration page documents it.
  tplayad: uid => `https://offerwall.tplayad.com/10135/${encodeURIComponent(uid)}`,
  // FlexWall app 599 (https://quantumfinai.me), API key in the query, member id as user_id.
  flexwall: uid => `https://flexwall.net/iframe/index.php?app_id=599&user_id=${encodeURIComponent(uid)}`,
  // CPX Research app 37194: their wall takes the member id as ext_user_id. This app does not
  // require the secure hash on the wall link, so no partner secret ever reaches the page.
  cpxresearch: uid => `https://offers.cpx-research.com/index.php?app_id=37194&ext_user_id=${encodeURIComponent(uid)}`,
  // TheoremReach app 25734: the api_key is the public wall key their integration page prints.
  theoremreach: uid => `https://theoremreach.com/respondent_entry/direct?api_key=685a6270df6d7ebb59ce133835c0&user_id=${encodeURIComponent(uid)}`,
  // PixyLabs / Skylup publisher 624: the iframe wall their onboarding gives, member id as uid.
  pixylabs: uid => `https://offerwall.pixylabs.co/?pid=624&uid=${encodeURIComponent(uid)}`
};
const hasWallUrl = name => Object.hasOwn(WALL_URLS, wallSlug(name));
const wallUrlFor = (name, uid) => hasWallUrl(name) && uid ? WALL_URLS[wallSlug(name)](uid) : '';

function wallCard(p) {
  const mono = String(p.name||'?').replace(/[^A-Za-z0-9 ]/g,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('');
  // A network card never sends the member to the partner's own website. The click opens that
  // network's offers inside QuantumFinAI; a network whose wall is not wired yet says so in the
  // panel instead of redirecting anywhere.
  const wired = hasWallUrl(p.name);
  const action = user && user.id && wired
    ? `<button class="btn start" data-wallpanel="${esc(p.name)}" aria-label="Open ${esc(p.name)} offers">Open offers</button>`
    : (!user && wired)
      ? `<button class="btn start" data-auth="login" aria-label="Sign in to open ${esc(p.name)}">Sign in</button>`
      : (!user ? `<button class="btn start" data-auth="signup" aria-label="Join to open ${esc(p.name)}">Join</button>` : '');
  return `<article class="offer panel">
    <div class="art wall-art" style="aspect-ratio:1/1">${(() => { const slug = String(p.name||'').toLowerCase().replace(/[^a-z0-9]/g,''); return logoSrc(p.name) ? logoChip(logoSrc(p.name), mono, DARK_ART.has(slug), slug) : chipInner(`<span class="mono" style="font-size:30px;color:#141c3a">${esc(mono)}</span>`); })()}<span class="network">Offerwall</span></div>
    <div class="card-body"><h3>${esc(p.name)}</h3>
    <div class="between"><div><span class="points wall-note">${esc(String(p.description||'Surveys, apps and games').split(/[.|]/)[0].slice(0,30))}</span><span class="value">${SHARE_LINE}</span></div>
    ${action || `<span class="btn start" aria-disabled="true">Soon</span>`}</div></div></article>`;
}

// Every network card opens its offers here, on quantumfinai.me, never on the partner's own site.
// The wall runs in a frame inside the page; the new-tab link is the fallback for a wall that
// refuses to be framed, and a network with no wired wall says so plainly.
function openWallPanel(name) {
  const partner = (LIVE.partners || []).find(p => String(p.name) === String(name)) || { name };
  const tracked = user && user.id ? wallUrlFor(partner.name, user.id) : '';
  const head = `<div class="between"><div><strong>${esc(partner.name)}</strong><span class="value">${SHARE_LINE}</span></div></div>`;
  const body = tracked
    ? `${head}<iframe class="wall-frame" src="${esc(tracked)}" title="${esc(partner.name)} offers" loading="lazy" referrerpolicy="no-referrer-when-downgrade" style="width:100%;height:min(68vh,700px);border:0;border-radius:14px;background:#0b0f1f;margin-top:10px"></iframe>
       <p class="hint">This wall runs inside QuantumFinAI. If it stays blank, <a href="${esc(tracked)}" target="_blank" rel="noopener noreferrer">open it in a new tab</a>. A confirmed completion credits your account automatically.</p>`
    : `${head}<p>${esc(partner.name)}'s offers are not published on QuantumFinAI yet, so there is nothing to open for it right now. A network appears here the moment its wall goes live.</p>`;
  openDialog(`${partner.name} · offers`, body + `<button class="btn secondary wide" data-close>Close</button>`, 'large');
}

// The payout list always comes from the database, so the page never advertises a method
// that is switched off. Labels are shortened for the band, marks fall back to the coin.
const METHOD_MARK = {paypal:'paypal', amazon:'amazon', googleplay:'play', itunes:'apple', binance:'btc', bitcoin:'btc', litecoin:'eth', cwallet:'usdc', usdt:'usdc'};
// A cashout row shows the payout method's real name, not the database code.
const methodName = code => {
  const hit = WITHDRAW_METHODS.find(m => String(m.id) === String(code));
  if (hit) return hit.label;
  return String(code || 'Cashout').replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase());
};
const shortMethod = label => String(label||'').replace(/\s*\([^)]*\)/,'').replace(/\s*gift card$/i,'').replace(/^Apple \/ iTunes$/,'Apple / iTunes').trim();
function applyMethods(rows) {
  if (!Array.isArray(rows) || !rows.length) return false;
  WITHDRAW_METHODS.length = 0;
  rows.forEach(m => WITHDRAW_METHODS.push({id:m.code, mark:METHOD_MARK[m.code]||'btc', label:shortMethod(m.label), minPoints:Number(m.min_points)||1000, fee:Number(m.fee_pct)||0, processing:'Reviewed before payout'}));
  return true;
}
function paintMethods() {
  const list = document.querySelector('.payments');
  if (list) list.innerHTML = WITHDRAW_METHODS.map(m => `<li>${paymentMark(m.mark||m.id)}${esc(m.label)}</li>`).join('');
  const tile = document.querySelector('[data-value="methods"]');
  if (tile) tile.textContent = WITHDRAW_METHODS.length;
}
// INTEGRATION: FEATURED WALLS
// The rail shows the real active partners. No invented offers and no invented point
// values: a partner appears only when it is active in the database, and the section
// hides itself when none are.
// AdBlueMedia is served by its own section, so its partner row never becomes a wall tile:
// the tile would only repeat the section and carry a placeholder mark.
const ownSectionPartner = name => /^adbluemedia$/i.test(String(name || '').trim());
function paintRail() {
  const rail = document.getElementById('rail');
  if (!rail) return;
  const partners = (LIVE.partners || []).filter(p => !ownSectionPartner(p.name));
  const section = document.getElementById('featured');
  if (!partners.length) { if (section) section.hidden = true; rail.innerHTML = ''; return; }
  if (section) section.hidden = false;
  const monogram = name => String(name||'?').replace(/[^A-Za-z0-9 ]/g,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('');
  rail.innerHTML = partners.slice(0,8).map(p => `<article class="offer panel">
    <div class="art wall-art"><span class="mono" aria-hidden="true">${esc(monogram(p.name))}</span><span class="network">Offerwall</span></div>
    <div class="card-body"><h3>${esc(p.name)}</h3>
    <div class="between"><div><span class="points wall-note">${esc((p.description||'Surveys, apps and games').split(/[.|]/)[0].slice(0,30))}</span><span class="value">${SHARE_LINE}</span></div>
    <button class="btn start" data-auth="signup" aria-label="Join to open ${esc(p.name)}">Join</button></div></div></article>`).join('');
}

// INTEGRATION: POINTS ECONOMY
// Points are integers. Partner gross is converted to a member reward exactly once.
const POINTS_PER_USD = 1000;
const MEMBER_SHARE = 0.65;
const toPoints = usd => Math.round(usd * POINTS_PER_USD);
const memberPoints = grossUSD => Math.floor(toPoints(grossUSD) * MEMBER_SHARE);
// The partner reward is shown in full; the member's share is what the balance receives.
const count = n => Number(n).toLocaleString('en-US');
const usdFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = pts => usdFormat.format(pts / POINTS_PER_USD);
const shareLabel = Math.round(MEMBER_SHARE * 100) + '%';
// One line reused on every wall card, so the partner rate and the member share are
// always stated together and never drift apart.
const SHARE_LINE = `${count(POINTS_PER_USD)} pts per $1 \u00b7 you keep ${shareLabel}`;

// INTEGRATION: WITHDRAWAL METHODS
const WITHDRAW_METHODS = [
  {id:'paypal', label:'PayPal', minPoints:toPoints(1), processing:'Within 24 hours'},
  {id:'visa', label:'Visa', minPoints:toPoints(5), processing:'1–2 days'},
  {id:'amazon', label:'Amazon', minPoints:toPoints(5), processing:'Within 1 hour'},
  {id:'apple', label:'Apple', minPoints:toPoints(5), processing:'Within 1 hour'},
  {id:'play', label:'Google Play', minPoints:toPoints(5), processing:'Within 1 hour'},
  {id:'steam', label:'Steam', minPoints:toPoints(5), processing:'Within 1 hour'},
  {id:'btc', label:'Bitcoin', minPoints:toPoints(10), processing:'1–2 days'},
  {id:'eth', label:'Ethereum', minPoints:toPoints(10), processing:'1–2 days'},
  {id:'usdc', label:'USDC', minPoints:toPoints(2), processing:'Within 24 hours'}
];
const minimum = Math.min(...WITHDRAW_METHODS.map(m => m.minPoints));

// INTEGRATION: OFFERWALLS & POSTBACKS
// Supply HTTPS embed URLs. Only the backend should verify signed partner
// postbacks, deduplicate event IDs and append confirmed ledger entries.
const GROUPS = {
  anglophone: ['US','CA','GB','AU','NZ','IE'],
  europe: ['FR','DE','ES','IT','NL','BE','PT','AT','CH','SE','NO','DK','FI','PL','RO','GR','CZ','HU'],
  mena: ['MA','DZ','TN','EG','SA','AE','KW','QA','OM','BH','JO','TR'],
  asia: ['IN','PK','BD','PH','ID','MY','SG','TH','VN','HK','TW','JP','KR'],
  latam: ['BR','MX','AR','CL','CO','PE']
};
const ALL = Object.values(GROUPS).flat();
const mark = name => name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();

// status 'active' = live partner, 'pending' = signed or in progress, shown as coming soon.
// Countries are the markets each partner serves; an offer only shows to a visitor there.
const OFFERWALLS = [
  {id:'cpx',        name:'CPX Research', status:'active',  countries:[...ALL]},
  {id:'mobivortex', name:'MobiVortex',   status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.latam,...GROUPS.asia]},
  {id:'theoremreach',name:'TheoremReach',status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.asia,...GROUPS.latam]},
  {id:'mooffers',   name:'Mooffers',     status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia,...GROUPS.latam]},
  {id:'offery',     name:'Offery',       status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia,...GROUPS.latam]},
  {id:'gemiad',     name:'GemiAd',       status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia]},
  {id:'sharklio',   name:'Sharklio',     status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia,...GROUPS.latam]},
  {id:'pixylabs',   name:'PixyLabs',     status:'active',  countries:[...GROUPS.mena,...GROUPS.europe]},
  {id:'pubscale',   name:'PubScale',     status:'pending', countries:[...ALL]},
  {id:'besitos',    name:'Besitos',      status:'pending', countries:[...ALL]},
  {id:'adworkmedia',name:'AdWork Media', status:'pending', countries:[...ALL]},
  {id:'edgecash',   name:'EdgeCash',     status:'pending', countries:[...ALL]},
  {id:'hangmyads',  name:'HangMyAds',    status:'pending', countries:[...ALL]},
  {id:'fundolab',   name:'Fundo Lab',    status:'pending', countries:[...ALL]}
].map(w => ({...w, monogram: mark(w.name), iframeUrl:'', postbackUrl:''}));

// Official network marks carried over from the previous site build, now hosted with the
// site under /assets/networks/. A network with no file keeps its monogram; nothing is drawn.
const NET_LOGO = {
  mobivortex:'/assets/networks/mobivortex.png',
  mooffers:'/assets/networks/mooffers.png',
  offery:'/assets/networks/offery.png',
  theoremreach:'/assets/networks/theoremreach.png',
  // Marks taken from each network's own site (CPX Research and GemiAd publish an SVG wordmark).
  cpxresearch:'/assets/networks/cpxresearch.svg',
  gemiad:'/assets/networks/gemiad-v3.svg',
  moonetix:'/assets/networks/moonetix.png',
  // The mark PixyLabs publishes on pixylabs.co itself.
  pixylabs:'/assets/networks/pixylabs.png',
  // The Upwall mark, cropped from the logo Upwall publishes on upwall.io.
  upwall:'/assets/networks/upwall.png',
  // The Tplayad mark they publish as their app icon on tplayad.com.
  tplayad:'/assets/networks/tplayad.svg'
};
const logoSrc = name => NET_LOGO[String(name||'').toLowerCase().replace(/[^a-z0-9]/g,'')] || '';
const logoImg = (src, size=30) => `<img src="${src}" alt="" width="${size}" height="${size}" loading="lazy" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:6px;display:block" onerror="this.style.display='none';this.nextElementSibling.style.display='inline'"><span class="mono" style="display:none">`;
// Card art: the mark fills the tile, keeps its aspect ratio and stays sharp (SVG where the
// network publishes one). A network without a file shows a large monogram instead.
// One rule for every network: the mark sits in the same light rounded chip, so a dark mark
// stays readable and the nine cards read as one set. The chip is the same size everywhere.
const CHIP_BOX = 'width:118px;height:70px;border-radius:16px;display:grid;place-items:center;overflow:hidden;box-shadow:0 6px 18px rgb(0 0 0 / 25%)';
// Marks published on a dark tile keep that tile, so the chip is the tile: same size and radius
// everywhere, only the tone follows the artwork.
const DARK_ART = new Set(['offery','moonetix','tplayad']);
const chipInner = (content, dark=false) => `<span style="position:absolute;inset:0;display:grid;place-items:center"><span style="${CHIP_BOX};background:${dark?'#0b0f1c':'#f5f6fb'}">${content}</span></span>`;
// Optical sizing: wordmarks run wide, square marks run tall, so every mark covers about the
// same ink area inside the same tile.
const LOGO_BOX = {
  cpxresearch:{w:104,h:30}, gemiad:{w:104,h:30}, offery:{w:104,h:30},
  theoremreach:{w:60,h:60}, mobivortex:{w:60,h:60}, mooffers:{w:60,h:60}, moonetix:{w:58,h:58},
  pixylabs:{w:104,h:60}, upwall:{w:60,h:60}, tplayad:{w:60,h:60}
};
const logoChip = (src, mono, dark=false, slug='') => {
  const box = LOGO_BOX[slug] || {w:88,h:44};
  return chipInner(`<img src="${src}" alt="" loading="lazy" style="width:${box.w}px;height:${box.h}px;object-fit:contain;display:block" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"><span class="mono" style="display:none;font-size:30px;color:${dark?'#e6ebff':'#141c3a'}">${esc(mono)}</span>`, dark);
};
const wallMark = w => {
  const src = logoSrc(w.name);
  return src
    ? `<span class="wallmark" aria-hidden="true">${logoImg(src)}${esc(w.monogram)}</span></span>`
    : `<span class="wallmark" aria-hidden="true">${esc(w.monogram)}</span>`;
};

// Visitor country, resolved the same way the live site does it (/cdn-cgi/trace).
// Unknown country hides every offer and wall.
let visitorCountry = null;
async function resolveCountry() {
  try {
    const res = await fetch('/cdn-cgi/trace', {cache:'no-store', credentials:'omit'});
    if (!res.ok) return null;
    const loc = (await res.text()).match(/^loc=([A-Z]{2})$/m);
    const code = loc && loc[1];
    return code && code !== 'XX' && code !== 'T1' ? code : null;
  } catch (e) { return null; }
}
const wallVisible = w => w.status === 'active' && !!visitorCountry && w.countries.includes(visitorCountry);
const pendingWalls = () => visitorCountry ? OFFERWALLS.filter(w => w.status === 'pending' && w.countries.includes(visitorCountry)) : [];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = str => String(str).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 960px)');
const paths = {
  menu:'M3 6h18M3 12h18M3 18h18',
  x:'M6 6l12 12M6 18 18 6',
  left:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7', down:'M5 9l7 7 7-7',
  arrow:'M4 12h16m-7-7 7 7-7 7', upRight:'M5 19 19 5M6 5h13v13',
  spark:'m10 3 2.4 6.6L19 12l-6.6 2.4L10 21l-2.4-6.6L1 12l6.6-2.4ZM19 1v6M16 4h6',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  play:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM10 8l6 4-6 4z',
  users:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8.5 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8ZM16 3.5a4 4 0 0 1 0 7.2M18 14.5q4 1 4 6.5',
  layers:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
  wallet:'M20 9V7H5a2 2 0 0 1-.5-4L17 2v5M3 5v14q0 2 2 2h15v-5M22 11h-6a2.5 2.5 0 0 0 0 5h6zM17 13.5h.1',
  trophy:'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2v1q0 5 5 5M18 5h4v1q0 5-5 5M12 14v3q0 3-5 4h10q-5-1-5-4',
  mail:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM2 6l10 7 10-7',
  lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  eye:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  hide:'M2 2l20 20M9 5.5Q16 3 22 12l-3 4M6 7l-4 5q6 9 14 6M10 10q-3 5 4 4',
  flame:'M12 2c1 6-6 7-4 12-2-1-3-3-3-4C-2 26 22 26 20 13c-.6-4-3-7-8-11Z',
  checkCircle:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM7 12l3 3 7-7',
  check:'M4 12l5 5L20 6', plus:'M12 5v14M5 12h14',
  bolt:'M14 2 3 14h8l-1 8 11-12h-8z',
  game:'M8 6h8q4 0 5 6l1 5q0 5-6-1H8q-6 6-6 1l1-5q1-6 5-6ZM6 11h4M8 9v4M15 12h.2M18 10h.2',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  bell:'M5 10a7 7 0 0 1 14 0q0 5 2 7H3q2-2 2-7ZM10 21q2 2 4 0',
  pause:'M9 6v12M15 6v12', person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2q0-5 8-5t8 5v2Z',
  tag:'M3 3h9l10 10-9 9L3 12ZM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM11 18h2',
  desktop:'M2 4h20v13H2zM8 21h8M12 17v4',
  coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6l5 6-5 6-5-6Z',
  logout:'M10 3H3v18h7M10 12h12l-5-5M22 12l-5 5',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7v5l4 2',
  crown:'m2 6 5 5 5-8 5 8 5-5-3 12H5ZM6 21h12',
  gift:'M3 9h18v4H3zM5 13h14v8H5zM12 9v12M8 9a2.5 2.5 0 1 1 4-3 2.5 2.5 0 1 1 4 3',
  share:'M8 12l8-5M8 12l8 5M5 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  copy:'M9 9h11v11H9zM5 15V4h11',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1'
};
function icon(name) {
  const fill = name === 'flame' ? 'currentColor' : 'none';
  return `<svg aria-hidden="true" class="icon i-${name}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/>${name === 'flame' ? '<path fill="var(--bg)" stroke="none" d="M12 12q-7 8 0 8 6 0 0-8"/>' : ''}</svg>`;
}
function paymentMark(id) {
  const marks = {
    paypal:'<path d="M9 4h10q11 0 7 10-2 6-11 6l-2 8H4Z"/><path opacity=".55" d="M14 11h10q10 0 5 10-2 4-10 4l-1 6h-8Z"/>',
    visa:'<text x="1" y="23" font-size="14" font-weight="700" font-style="italic" letter-spacing="-1.3">VISA</text>',
    amazon:'<text x="9" y="22" font-size="26" font-weight="700">a</text><path d="M3 24q14 7 25 0l-1-2 5 1-2 5-1-2Q17 36 3 24"/>',
    apple:'<path d="M18 9q0-7 7-8 0 7-7 8m0 2q-10-5-13 6c-1 6 5 16 9 15q4-2 7 0 5 2 9-8-8-5-1-12-4-5-11-1"/>',
    play:'<path d="M5 3v30l15-15ZM8 3l16 9-3 4ZM8 33l16-9-3-4Zm15-15 3 4 6-4-6-4Z"/>',
    steam:'<circle cx="22" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="22" cy="12" r="4"/><path d="m1 16 10 5 5-11 9 9-10 9Q9 35 5 24l-4-2Z"/>',
    btc:'<text x="6" y="27" font-weight="700" font-size="27" transform="rotate(12 18 18)">₿</text>',
    eth:'<path d="M18 1 7 18l11 6 11-6Zm0 25-11-5 11 14 11-14Z"/><path fill="var(--ink)" opacity=".35" d="M18 1v23l11-6Zm0 25v9l11-14Z"/>',
    usdc:'<path stroke="currentColor" fill="none" stroke-width="2.6" d="M12 4a15 15 0 0 0 0 28M24 4a15 15 0 0 1 0 28M23 13c-1-5-10-4-10 1s10 2 10 8-10 5-10 1M18 7v4M18 26v3"/>'
  };
  return `<svg class="paymark" viewBox="0 0 36 36" aria-hidden="true" fill="currentColor">${marks[id]}</svg>`;
}

// No invented catalogue. Member offers come from the partner walls; the offers table
// holds no per-offer rows today, so this stays empty and Quick start hides itself.
let offers = [];

// One shared SVG sprite keeps each card light, including in the catalog dialog.
function buildArt() {
  const gradient = (id, ...colors) => `<linearGradient id="${id}" x2="0.35" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const spot = (id, ...colors) => gradient(id,...colors).replaceAll('linearGradient','radialGradient').replace('x2="0.35" y2="1"', 'cx=".34" cy=".24" r=".79"');
  const flare = (x,y,s) => `<path transform="translate(${x} ${y}) scale(${s})" fill="white" d="M0-12Q1-1 10 0 1 1 0 12-1 1-10 0-1-1 0-12"/>`;
  const stars = repeat(57,i=>`<circle cx="${(i*137)%360}" cy="${(i*i*89)%216}" r="${.45+i%5*.29}" opacity="${.32+i%6*.12}" fill="white"/>`);
  const bg = id => `<path fill="url(#${id})" d="M0 0h360v216H0z"/>`;
  const art = {};
  let defs = gradient('space','#120955','#4925b2','#ae65ff') + spot('moon','#ffc6f5','#eb81fc','#8232c8','#301682') +
    gradient('body','#a8caff','#fff','#eceeff','#8e8be2','#41379a') + gradient('fin','#ffacca','#ff387d','#900558') +
    spot('glass','#8efaff','#189ff7','#22149b','#1b095e') + gradient('fire','#fff','#ffe59b','#ff7d3c','#fe489b');
  art.rocket = bg('space') + stars + `
    <path fill="#a693ff" opacity=".22" d="M0 166 239 5 0 189ZM177 216 360 91v-7ZM0 83 148 0h-4Z"/>
    <g transform="rotate(-25 292 168)">
      <ellipse cx="291" cy="168" rx="106" ry="16" stroke="#e49dff" stroke-width="8" fill="none"/>
      <circle cx="292" cy="168" r="60" fill="url(#moon)"/>
      <path d="M238 144q54 18 108-2M232 169q58 14 119-2" stroke="#fcacff" stroke-width="7" opacity=".25" fill="none"/>
      <path d="M185 168c0 23 212 23 212 0" fill="none" stroke="#ffcaff" stroke-width="7"/>
    </g><circle cx="63" cy="81" r="15" fill="url(#moon)"/>
    <g transform="translate(182 107) rotate(49)">
      <path d="M-16 48-9 184 15 48Z" fill="url(#fire)"/><path d="M-8 49-3 138 9 49" fill="white"/>
      <path fill="url(#fin)" d="M-23-4Q-69 18-53 75L-25 46H25L53 75Q69 18 23-4Z"/>
      <path fill="#271776" d="M-27 32h54L19 62h-38Z"/><path fill="#9cbbff" d="M-22 51h44v6h-44Z"/>
      <path d="M0-99Q-61-39-27 44Q0 51 27 44 61-39 0-99Z" fill="url(#body)"/>
      <path d="M0-99Q-20-78-27-55Q0-62 27-55 19-80 0-99Z" fill="url(#fin)"/>
      <circle cy="-15" r="25" fill="#49308e"/><circle cy="-16" r="22" fill="url(#glass)" stroke="#fefbff" stroke-width="4"/>
      <path d="M-13-20q2-9 13-10" stroke="white" opacity=".9" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path fill="url(#fin)" d="M0 14Q-18 44 0 75 18 44 0 14"/>
    </g>` + flare(108,51,1.1)+flare(291,85,.9)+flare(197,168,.6);
  defs += gradient('sky','#136bf2','#64d8ff','#fff4bd') + gradient('grass','#bcfa56','#48ba49','#056c62') +
    gradient('roof','#75eaff','#2176e8','#1c349a');
  const tower = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
    <path fill="#ffe9b4" d="M-17 0H17V95H-17Z"/><path fill="#ae8abd" d="M1 0H17V95H1Z"/>
    <path fill="#fff9df" d="M-21 0h40v10h-40z"/><path fill="#344585" d="M-10 34v-9q4-9 8 0v9ZM6 34v-9q4-9 8 0v9Z"/>
    <path fill="#68429f" d="M-24 3 0-46 24 3Z"/><path fill="url(#roof)" d="M-25 0Q-8-22 0-52 7-22 25 0Z"/>
    <path fill="#fff" opacity=".5" d="M-21-3-1-44-9-3Z"/><path stroke="#854764" stroke-width="2" d="M0-49v-18"/>
    <path fill="#ff486a" d="M1-69q12-6 25 2l-7 4 7 3Q16-64 1-59Z"/></g>`;
  const pine = (x,y,s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-50 10-25H6L16-9H9L20 4H-20L-9-9H-16L-6-25H-10Z"/>`;
  art.castle = bg('sky') + `<path fill="#fff" opacity=".87" d="M0 62q17-17 33 2 23-31 47 13 19-6 35 18H0Zm360-10q-12-12-29 1-31-8-34 19-23-2-33 17h96Z"/>
    <path fill="#6794cb" d="M0 117 36 82 85 144 156 60 233 148 292 87 319 114 360 78V201H0Z"/>
    <path fill="#e1ffff" d="m7 111 29-29 29 36-27-22-5 9-3-9Zm255 9 30-33 25 26-25-13-2 6-7-3Z"/>
    <path fill="#258b95" d="m0 95 102 62 156-13 102-34v90H0Z"/>
    ${tower(213,90,.78)}${tower(147,97,.84)}${tower(180,85,1.12)}
    <path fill="#ffefc6" d="M120 137h120v54H120z"/><path fill="url(#roof)" d="m120 136 60-32 60 32Z"/>
    <path fill="#44246f" stroke="#e09c68" stroke-width="5" d="M164 183v-23q16-25 32 0v23Z"/>${tower(120,120,.75)}${tower(240,120,.75)}
    <path fill="url(#grass)" d="M0 136q50 56 120 40t136-1 104-33v74H0Z"/>
    <path fill="#ffdc91" d="M169 170h19q-56 10 0 17t21 36h-61q55-16 9-25t12-28Z"/>
    <g fill="#09564e">${repeat(14,i=>pine(i<7?i*16:265+(i-7)*16,211,1.9-(i%7)*.22))}</g>
    <path d="M0 182q65 36 129 15L99 216H0Zm360-20q-30 48-116 46l14 8h102Z" fill="#139557"/>`;
  defs += gradient('emerald','#012740','#067578','#12224c') + spot('halo','#88fffa','#08d6ae','#00506a')+
    gradient('crystal','#ecffff','#5affef','#12e4ca','#04a4b8');
  const crystal = `<path d="M-95-23-54-63H54L95-23 0 77Z" fill="url(#crystal)" stroke="#bcfffc" stroke-width="2"/>
    <path fill="#00acba" d="M-95-23h50L0 77ZM45-23h50L0 77Z"/>
    <path fill="#00f8ca" d="M-45-23 0 77 0-23 45-23 22 20 13-12Z"/>
    <path fill="#00779c" d="M0 77-45-23-62-11ZM0 77 45-23 63-23Z"/>
    <path fill="#b4fff6" d="M-95-23-54-63-45-23 0-63 45-23Z"/>
    <path fill="#07e1cc" d="M-54-63H0L-45-23ZM0-63H54L45-23Z"/>
    <path fill="none" stroke="white" opacity=".7" stroke-width="2" d="M-95-23H95M-54-63-45-23 0 77 45-23 54-63"/>`;
  art.gem = bg('emerald') + `<ellipse cx="180" cy="118" rx="154" ry="108" fill="url(#halo)" opacity=".7"/>
    <path fill="#89f8ff" opacity=".12" d="M125 0 0 183 0 115 68 0ZM154 0 61 216 200 0ZM250 0 155 216 307 0Z"/>` + stars +
    repeat(6,i=>`<g transform="translate(${[35,76,307,319,80,255][i]} ${[152,63,72,158,195,195][i]}) rotate(${(i+1)*37}) scale(${.1+i%2*.1})">${crystal}</g>`)+
    `<g transform="translate(180 110) rotate(-9)">${crystal}</g>`+flare(112,94,1.6)+flare(218,39,1.1)+flare(286,137,.83)+flare(146,137,.7);
  defs += gradient('sunset','#381c74','#ef5070','#ffbd55')+gradient('sun','#fffcc4','#ff9e31')+
    gradient('paint','#fff38a','#ffb11c','#eb5507','#a0192e')+gradient('window','#fa9c77','#6c306a','#191338');
  art.car = bg('sunset') + `<circle cx="222" cy="95" r="78" fill="url(#sun)"/>
    ${repeat(7,i=>`<path d="M135 ${69+10*i}h180" stroke="#f26667" stroke-width="${i*.6+1}"/>`)}
    ${repeat(25,i=>`<path fill="#30174e" opacity=".8" d="M${i*15} 160v-${20+Math.abs(i-13)*4+i*39%38}h16V160"/>`)}
    <path fill="#191133" d="M0 139h360v77H0Z"/>
    <path stroke="#983663" stroke-width="2" d="M0 165h360M0 190h360M0 207h360M0 160l100-25M2 216l120-76M359 184l-60-48M359 216l-100-80"/>
    <path fill="#211039" d="M41 148Q54 82 31 55L6 76Q8 56 26 51L0 55q10-16 27-10L12 26Q29 27 36 43 46 24 70 36L45 46Q70 40 80 66L45 53Q62 103 53 148Z"/>
    <ellipse cx="187" cy="186" rx="148" ry="14" fill="#0c0917"/>
    <g transform="rotate(-4 180 130)">
    <path fill="url(#paint)" stroke="#6d1b39" stroke-width="2" d="M41 154 55 134 112 120 167 90Q187 81 255 90L294 119 324 126 318 170 240 175 214 183 48 178Z"/>
    <path fill="#ffda58" d="M55 134 122 117 272 123 224 133 100 142Z"/>
    <path fill="url(#window)" stroke="#201032" stroke-width="4" d="M137 117 176 94Q220 89 246 94l-15 26Zm107 3 12-23 30 23Z"/>
    <path fill="#2a1431" d="M46 149H97L76 173H45Zm43 24 16-23 55 4 13 19Zm82-20 42-5 10 28-32-3Zm84-17 49-10-19 34-28 7Z"/>
    <path fill="#fff" stroke="#fffcb0" stroke-width="3" d="m45 140 8-4 42 6-12 4H48Zm104 4 68-11-13 12-42 4Z"/>
    <path fill="#100c22" d="M43 174 218 177 235 185 58 184 32 180Z"/>
    ${[237,308].map((x,i)=>`<g transform="translate(${x} ${163-11*i}) scale(${i?.69:1}  ${i?.82:1})"><ellipse rx="23" ry="32" fill="#100d20"/><ellipse rx="14" ry="24" fill="#52355d" stroke="#a790b2" stroke-width="2"/><path fill="#120e24" d="M-9-16 0-7 9-16 5-2 10 12 0 6-9 15-5 0Z"/></g>`).join('')}
    </g>` + flare(185,148,1.2);
  defs += gradient('pet','#244ec4','#439ffa','#92eeff') + spot('fur','#ffe085','#ffab38','#ec5d10','#943a18') +
    spot('cream','#fffefa','#fff4cd','#ffdeb0');
  art.fox = bg('pet')+`<g fill="#ddf6ff" opacity=".43">
    <circle cx="32" cy="158" r="50"/><circle cx="62" cy="207" r="64"/><circle cx="351" cy="171" r="54"/>
    <circle cx="308" cy="219" r="55"/></g>
    <g transform="translate(180 118) rotate(8)">
    <ellipse cy="103" rx="71" ry="61" fill="url(#fur)"/><ellipse cy="111" rx="49" ry="59" fill="url(#cream)"/>
    ${[-1,1].map(d=>`<g transform="scale(${d} 1)">
      <path fill="url(#fur)" d="M37-53Q72-120 92-94 105-52 86-5Z"/>
      <path fill="#93331c" d="M53-51Q79-92 83-78L80-22Z"/>
      <path fill="#ff9780" d="M62-47 80-67 78-36Z"/></g>`).join('')}
    <path fill="url(#fur)" d="M-96 9Q-88-69-30-70l-12-12 35 10-4-13 29 16Q89-64 96 9C120 94-119 94-96 9Z"/>
    <path fill="url(#cream)" d="M-97 6Q-86-5-54 15-25 33-18 9Q0-4 18 9 25 33 54 15 86-5 97 6C114 93-114 93-97 6Z"/>
    ${[-1,1].map(d=>`<g transform="scale(${d} 1)"><ellipse cx="46" cy="-3" rx="12" ry="15" fill="#301b1a"/><circle cx="42" cy="-9" r="4.5" fill="white"/>
    <ellipse cx="40" cy="-31" rx="13" ry="7" transform="rotate(14 40 -31)" fill="#ffeab4"/><ellipse cx="66" cy="17" rx="12" ry="5" fill="#ff9683"/></g>`).join('')}
    <path fill="#30201d" d="M-14 9q14-10 28 0 0 8-14 12-14-4-14-12M-23 30Q-5 34 0 22q10 12 23 8Q19 58 0 59-19 58-23 30"/>
    <path fill="#ff778a" d="M-14 48Q0 38 14 48 0 68-14 48"/>
    <path stroke="#32171b" stroke-width="4" stroke-linecap="round" fill="none" d="M0 15v8q-12 16-28 4M0 23q14 16 28 4"/>
    </g>`+flare(49,84,1.3)+flare(300,135,.9)+flare(322,77,1.5)+flare(64,150,.7);
  defs += gradient('music','#6128ae','#cb58bc','#fe948e')+gradient('phones','#fcdbff','#b78cfb','#6533cb','#390f8b')
    +gradient('snow','#08244e','#389dae','#f2ffdf')+gradient('paper','#5522ae','#617aff','#8deaff');
  art.sound = bg('music') + `<g stroke="#fff" fill="none" opacity=".24">${repeat(7,i=>`<circle cx="180" cy="106" r="${88+11*i}"/>`)}</g>
    <g transform="rotate(-18 180 115)"><path d="M108 138C70-6 290-6 252 138" fill="none" stroke="#321368" stroke-width="24"/>
    <path d="M106 133C68-11 292-11 254 133" fill="none" stroke="url(#phones)" stroke-width="18"/>
    ${[-1,1].map(d=>`<g transform="translate(180 152) scale(${d} 1) rotate(10)"><rect x="46" y="-46" width="54" height="80" rx="25" fill="url(#phones)"/><rect x="38" y="-51" width="29" height="90" rx="14" fill="#230e4e"/><rect x="42" y="-50" width="16" height="84" rx="7" fill="#411885"/></g>`).join('')}</g>`+flare(75,91,1.4)+flare(285,156,1);
  art.peak = bg('snow')+stars+`<circle cx="216" cy="90" r="50" fill="#fff4b8"/><path d="m0 134 80-66 30 41 47-68 81 97 31-38 91 54v62H0Z" fill="#577b9f"/>
    <path fill="#fafcff" d="m0 134 80-66 30 41 47-68 81 97-64-51-16 34-12-18-57 42-8-28-12 8 6-34Z"/>
    <path fill="#194165" d="M0 168 76 123 95 155 156 49 144 148 186 122 242 178 320 100 360 154V216H0Z"/>
    <g fill="#0d2942">${repeat(27,i=>pine(i*14,213,Math.sin(i/4)+1.3))}</g>`;
  art.stack = bg('paper') + stars+repeat(3,i=>`<g transform="translate(180 ${148-40*i})">
    <path fill="#251367" d="m-89 0 88-45L89 0v10L0 55l-89-45Z"/>
    <path fill="${['#ffbc60','#4ddbfa','#fff'][i]}" d="m-89 0 89-46L89 0 0 46Z"/></g>`);
  $('.defs').insertAdjacentHTML('beforeend',defs+Object.entries(art).map(([id,svg])=>
    `<symbol id="art-${id}" viewBox="0 0 360 216" preserveAspectRatio="xMidYMid slice">${svg}</symbol>`).join(''));
}

function drawWaves() {
  const line = i => `M0 ${438+i*1.8}C290 ${427+i*5} 462 ${616-i*5} 649 ${358+i*1.9}S855 ${160+i*5} 1079 ${232-i*2}S1349 ${471-i*7} 1550 ${106+i*4}`;
  $('.hero-art').innerHTML = `<svg viewBox="0 0 1440 620" preserveAspectRatio="none">
    <defs><linearGradient id="wave"><stop stop-color="currentColor" stop-opacity="0"/><stop offset=".26" stop-color="currentColor" stop-opacity=".04"/><stop offset=".55" stop-color="currentColor" stop-opacity=".54"/><stop offset="1" stop-color="currentColor" stop-opacity=".36"/></linearGradient></defs>
    <g fill="none" stroke="url(#wave)">${repeat(39,i=>`<path d="${line(i)}" stroke-width="${i%12===0?1.5:.72}"/>`)}</g>
    ${repeat(175,i=>`<circle cx="${340+(i*677)%1111}" cy="${(i*i*17+i*3)%580}" r="${i%9===0?1.7:.85}" opacity="${.1+(i%5)*.1}" fill="currentColor"/>`)}</svg>`;
}

// INTEGRATION: SUPABASE AUTH
// With both values empty a local demo identity accepts any valid test credentials.
// Passwords are never saved. Configuring both values enables the Auth REST adapter.
// Use HTTPS in production and set the project's confirmation redirect to this page.
const memory = new Map();
function read(key, fallback, local = false) {
  try {
    const value = (local ? localStorage : sessionStorage).getItem(key);
    return value ? JSON.parse(value) : memory.get(key) ?? fallback;
  } catch { return memory.get(key) ?? fallback; }
}
function write(key, data, local = false) {
  memory.set(key, data);
  try {
    const storage = local ? localStorage : sessionStorage;
    if (data === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(data));
  } catch { /* Private browsing can limit storage to this document. */ }
}
const sessionKey = 'qf:session:' + (MOCK ? 'demo' : CONFIG.SUPABASE_URL);
async function authRequest(path, body, token) {
  const url = CONFIG.SUPABASE_URL.replace(/\/$/, '');
  if (!url.startsWith('https://') || !CONFIG.SUPABASE_ANON_KEY) throw Error('Complete both authentication settings to connect.');
  const headers = {'Content-Type':'application/json', apikey: CONFIG.SUPABASE_ANON_KEY};
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(url + '/auth/v1/' + path, {
    method:body ? 'POST':'GET', headers, body:JSON.stringify(body), signal:AbortSignal.timeout(15000)
  });
  const result = await response.json().catch(()=> ({}));
  if (!response.ok) throw Error(result.msg || result.error_description || result.message || 'Authentication failed. Please try again.');
  return result;
}
function saveSession(data) {
  if (!data?.user || (!MOCK && !data.access_token)) return null;
  write(sessionKey, {user:data.user, access_token:data.access_token, refresh_token:data.refresh_token});
  return data.user;
}
function demoUser(email) { return {user:{id:'demo:'+email.toLowerCase(),email}}; }
// One place for the sign-in call: the token is verified server-side by our edge function.
async function signinCall(email, password, token) {
  const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/signin', {
    method:'POST',
    headers:{'Content-Type':'application/json', apikey:CONFIG.SUPABASE_ANON_KEY, Authorization:'Bearer '+CONFIG.SUPABASE_ANON_KEY},
    body: JSON.stringify({email, password, token})
  });
  const d = await r.json().catch(()=>({}));
  return {ok:r.ok, error:d.error || 'Could not sign in', data:d};
}
// Turnstile issues a fresh token after a reset for a visitor who already passed.
async function waitToken(ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const t = tsAny();
    if (t) return t;
    await new Promise(r => setTimeout(r, 250));
  }
  return '';
}

const auth = {
  // Sign-up goes through the same edge function the live site calls: it runs the human
  // check, records the device check and consent, and returns a session.
  async signUp(email,password,name){
    const cap = tsAny() || await waitToken(8000);
    if (!cap) throw Error('Please complete the human check first.');
    const dev = await signupDevice();
    const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/signup', {
      method:'POST', headers:{apikey:CONFIG.SUPABASE_ANON_KEY,'Content-Type':'application/json'},
      body: JSON.stringify({email, password, name, token:cap, website:'', consent:true, policy_version:'2026-10-18',
        device_check:true, device_hash:dev.device_hash, fingerprint_hash:dev.fingerprint_hash, fp:dev.fp, proxy:null})
    });
    const d = await r.json().catch(()=>({}));
    if (!r.ok) throw Error(d.error || 'Could not create the account');
    if (d.session && d.session.access_token) sessWrite(d.session);
    else {
      // The account exists but no session came back. The raw password grant is captcha-gated
      // now, so take a fresh token and sign in through the same function as everyone else.
      tsReset('hero-ts'); tsReset('dialog-ts');
      const fresh = await waitToken(6000);
      const res = fresh ? await signinCall(email, password, fresh) : {ok:false};
      if (!res.ok) throw Error('Your account is ready. Please complete the human check and sign in.');
      sessWrite(res.data);
    }
    sendVerify();
    return await auth.getSession();
  },
  // Sign-in goes through our own edge function, which verifies the Turnstile token
  // server-side before it checks the password. No token, no session.
  async signIn(email,password){
    // The widget may still be solving when the form is sent: wait for it rather than
    // telling the visitor to do it again.
    const cap = tsAny() || await waitToken(8000);
    if (!cap) throw Error('Please complete the human check first.');
    // Supabase Auth verifies the Turnstile token itself (Attack Protection -> Captcha), so
    // the page goes straight to it: one round trip instead of browser -> edge function -> auth.
    let data = null, fallback = null;
    try {
      const base = CONFIG.SUPABASE_URL.replace(/\/$/, '');
      const r = await fetch(base + '/auth/v1/token?grant_type=password', {
        method:'POST',
        headers:{'Content-Type':'application/json', apikey:CONFIG.SUPABASE_ANON_KEY},
        body: JSON.stringify({email, password, gotrue_meta_security:{captcha_token:cap}}),
        signal: AbortSignal.timeout(15000)
      });
      const d = await r.json().catch(()=>({}));
      if (r.ok && d.access_token) data = d;
      else if (r.status === 400 || r.status === 401) throw Error(d.msg || d.error_description || d.message || 'Wrong email or password');
      else fallback = d.msg || ('Auth answered ' + r.status);
    } catch (e) {
      if (e && e.name === 'Error' && /Wrong|Invalid|credentials|password|expired/i.test(e.message) && !/^Auth answered/.test(e.message)) throw e;
      fallback = (e && e.message) || 'Network error';
    }
    if (!data) {
      // Fallback only: our edge function runs the same human check server-side.
      const res = await signinCall(email, password, cap);
      if (!res.ok) throw Error(res.error || fallback || 'Could not sign in');
      data = res.data;
    }
    sessWrite(data);
    return await auth.getSession();
  },
  async signOut(){
    try { localStorage.removeItem(SESS_KEY); } catch(_) {}
  },
  async getSession(){
    const s = sessRead();
    if (!s || !s.a) return null;
    const t = await tok();
    if (!t) return null;
    const r = await fetch(CONFIG.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:CONFIG.SUPABASE_ANON_KEY, Authorization:'Bearer '+t}});
    if (!r.ok) return null;
    const u = await r.json().catch(()=>null);
    return u && u.id ? {user:u} : null;
  }
};
const modal = $('#modal');
const drawer = $('#drawer');
const view = $('#view');
const sections = [['overview','Overview','grid'],['offers','Offers','tag'],['leaders','Leaders','trophy'],['cashout','Cashout','wallet'],['account','Account','person']];
// Pages a card opens instead of a tab. The five tabs stay exactly as they are.
const extraPages = [['surveys','Surveys','list'],['promotions','Promotions','crown'],['refer','Refer & earn','gift']];
const isPage = id => sections.some(s=>s[0]===id) || extraPages.some(s=>s[0]===id);
const pageTitle = id => (sections.find(s=>s[0]===id) || extraPages.find(s=>s[0]===id) || sections[0])[1];
let user, profile, destination, activePage, toastTimer, dialogReturn;
const dayMS = 86400000;
const today = () => new Date().toISOString().slice(0,10);
function weekStart() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay()+6)%7);
  return date.toISOString().slice(0,10);
}
const displayName = () => profile?.name || 'Member';
const initials = name => esc(name.slice(0,2).toUpperCase());
const points = n => `<span class="points">${icon('coin')}${count(n)} pts</span>`;
function makeProfile() {
  const name = String(user.email||'member').split('@')[0].split(/[._+-]/)[0].slice(0,20);
  const history = [1250,2800,450,3700,4200].map((value,i)=>({
    title:['Taste survey','Photo Studio','Travel survey','Puzzle Trail','Ocean Dive'][i], points:value,
    day:new Date(Date.now()-dayMS*i).toISOString().slice(0,10), status:'recorded'
  }));
  return {name:name.charAt(0).toUpperCase()+name.slice(1) || 'Member', history:MOCK?history:[], requests:[], started:[], read:false};
}
const profileKey = () => 'qf:member:'+user.id;
const save = () => write(profileKey(),profile,true);

// Sync the same demo account across tabs without replacing an in-progress form.
window.addEventListener('storage', event => {
  if (!user || !activePage || event.key !== profileKey() || !event.newValue) return;
  const fresh = read(profileKey(), null, true);
  if (!fresh) return;
  const previousBalance = balance();
  profile = fresh;
  updateShell();
  if (activePage === 'cashout') {
    if (previousBalance !== balance() && modal.open && $('[data-confirm]',modal)) {
      modal.close();
      notify('Balance changed. Please review your request again.');
    }
    $('#withdraw .between').innerHTML = 'Available ' + points(balance());
    $('.history').outerHTML = records();
    updateAmount();
  } else if (activePage === 'offers') {
    filterOffers();
  } else if (activePage === 'account' && document.activeElement === $('#name')) {
    $('.history').outerHTML = records();
  } else {
    renderPage(activePage,false);
  }
  if (modal.open && $('[data-complete],[data-start]', modal)) {
    const action = $('[data-complete],[data-start]', modal).dataset;
    showOffer(Number(action.start ?? action.complete));
  }
});
const credited = () => profile.history.filter(e=>e.status==='recorded');
const total = rows => rows.reduce((sum,row)=>sum+row.points,0);
let LIVE_BALANCE = null;
const balance = () => LIVE_BALANCE !== null ? LIVE_BALANCE : total(credited()) - total(profile.requests);
function streak() {
  const dates = new Set(credited().map(e=>e.day));
  let n = 0;
  while (dates.has(new Date(Date.now()-n*dayMS).toISOString().slice(0,10))) n++;
  return n;
}

// INTEGRATION: RECORDED EARNINGS
// Never compute ranks from unconfirmed clicks. Replace fixtures with verified,
// server-recorded earnings before launch. The browser is never a payout authority.
const demoNames = 'Lyra Kai Nova Miro Jules Ren Mira Theo Ari Zara Felix Nina Nico Uma Finn Oscar June Malik Beau Yuki Eva Mateo Ivy Levi Maya NicoB Noor Leo Owen Rose Milo Lina Sam Ada Cruz Nyx Vera Ken Arlo Amy Ravi Reese Lena Jay Indie Lou Ella Nia Eden Alex'.split(' ');
function sampleRecords() {
  return demoNames.map((name,i)=>({
    member:'m'+i, name, country:['CA','US','GB','FR','MA','AU','ES','JP'][i%8],
    status:'recorded', day:weekStart(), points:Math.round(88700*Math.pow(.944,i))+127*i%397
  }));
}
function buildLeaderboard(recordedEarnings) {
  const start = weekStart(), end = today(), sums = new Map();
  for (const row of recordedEarnings) {
    if (row.status !== 'recorded' || row.day < start || row.day > end || !Number.isSafeInteger(row.points) || row.points <= 0) continue;
    const prev = sums.get(row.member);
    sums.set(row.member, {...row,points:(prev?.points || 0) + row.points});
  }
  return [...sums.values()].sort((a,b)=> b.points-a.points || a.member.localeCompare(b.member)).slice(0,50);
}
const prizes = [100,60,40,20,15,10,10,5,5,5].map(toPoints);
function leaders() {
  try { return leadersBody(); }
  catch (e) { return `<div class="empty panel">${icon('trophy')}<h3>The board could not be loaded</h3><p>Reload the page to try again. Nothing is shown until real recorded earnings arrive.</p></div>`; }
}
function resetCountdown(){
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0));
  const daysAhead = ((8 - next.getUTCDay()) % 7) || 7;   // next Monday 00:00 UTC
  next.setUTCDate(next.getUTCDate() + daysAhead);
  const ms = next - now, d = Math.floor(ms/864e5), h = Math.floor(ms%864e5/36e5), m = Math.floor(ms%36e5/6e4);
  return `${d}d ${String(h).padStart(2,'0')}h ${String(m).padStart(2,'0')}m`;
}
function leadersBody() {
  const rows = LIVE.leaders || [];
  const pool = prizes.reduce((a,b)=>a+b,0);
  const head = `<h1 style="font-size:30px;line-height:1.15;margin:6px 0 6px;font-weight:800">${money(pool)} <span class="accent">in prizes</span></h1>
    <p class="rule" style="margin:0 0 18px">Weekly leaderboard · recorded earnings only · resets in ${resetCountdown()}</p>`;
  if (!rows.length) return `<div class="leaderboard">${head}<div class="empty panel">${icon('trophy')}<h3>No recorded earnings this week yet</h3><p>The board fills as soon as members have credited offers.</p></div></div>`;
  const board = rows.map(r=>({name:r.alias, points:r.points, country:'—'}));
  return `<div class="leaderboard">
    ${head}
    <div class="podium">${[1,0,2].filter(i=>board[i]).map(i=>`<article class="panel place p${i+1}" style="border-radius:18px">
      <span class="rank">#${i+1}</span><span class="avatar">${initials(board[i].name)}</span>
      <strong>${esc(board[i].name)}</strong><span>${money(board[i].points)} earned</span><span class="accent" style="font-weight:700">${money(prizes[i])} prize</span>
    </article>`).join('')}</div>
    <div class="panel table-wrap"><table><caption class="sr">Weekly rankings 4 to 50</caption>
    <thead><tr><th scope="col">Rank</th><th scope="col">Member</th><th scope="col">Country</th><th scope="col">Points</th><th scope="col">Prize</th></tr></thead>
    <tbody>${board.slice(3).map((r,i)=>`<tr class="${r.member===user?.id?'me':''}"><td>${i+4}</td><th scope="row"><span class="avatar">${initials(r.name)}</span>${esc(r.name)}</th><td>${esc(r.country)}</td>
    <td class="accent">${count(r.points)}</td><td>${prizes[i+3]?money(prizes[i+3]):'—'}</td></tr>`).join('')}</tbody></table></div></div>`;
}

function notify(message) {
  clearTimeout(toastTimer);
  $('#notice').textContent = message;
  toastTimer = setTimeout(()=>$('#notice').textContent='',4000);
}
let dialogOpenedAt = 0;
function openDialog(title, body, size='') {
  if (drawer.open) drawer.close();
  if (!modal.open) dialogReturn = document.activeElement;
  modal.className = size;
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = body;
  if (!modal.open) modal.showModal();
  dialogOpenedAt = performance.now();
  modal.scrollTop = 0;
  ($('[autofocus]',modal) || $('[data-close]',modal)).focus({preventScroll:true});
}
modal.addEventListener('close',()=>{
  if (modal.open) return;
  $('#dialog-body').replaceChildren();
  if (dialogReturn?.isConnected && dialogReturn.getClientRects().length) dialogReturn.focus({preventScroll:true});
  destination = null;
});
drawer.addEventListener('close',()=>$('.menu').setAttribute('aria-expanded','false'));
// A tap that opens a panel can deliver a second click on the backdrop (the ghost click a
// phone produces after the panel appears). That used to close the sign-in dialog the moment
// it opened and drop the visitor back on the sign-up card. Only a real gesture that starts
// on the backdrop closes a panel now.
[drawer,modal].forEach(dialog=>{
  let startedOutside = false;
  const outside = e => {
    const box = dialog.getBoundingClientRect();
    return e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom;
  };
  dialog.addEventListener('pointerdown', e => { startedOutside = e.target===dialog && outside(e); }, true);
  dialog.addEventListener('click', e => {
    if (e.target!==dialog) return;
    if (!e.isTrusted) return;                              // synthetic clicks never close a panel
    if (performance.now()-dialogOpenedAt < 600) return;     // not the tap that just opened it
    if (!startedOutside) return;                           // the gesture has to begin on the backdrop
    if (outside(e)) dialog.close();
  });
});

const info = {
  help:['Help center','Open an offer to check its device and task. If points are missing, look in Account for a recorded entry. In the demo, use “Confirm demo completion” on the offer to simulate partner approval.'],
  terms:['Terms of use','This preview is for testing. Sample offers, rankings, balances and withdrawals have no cash value. Use test credentials and keep personal payment information out of the demo.'],
  privacy:['Privacy policy','The demo keeps your email and session in this tab and saves your profile and activity in browser storage. It does not store your password. Configured authentication sends credentials directly to the configured project. Inter is served by Google Fonts.'],
  storage:['Cookie settings','Only essential browser storage is used for sessions and demo activity. No advertising or analytics cookies are set. Clear site data in your browser to remove local records.'],
  locale:['Language and currency','English and US dollars are available in this preview.']
};
function information(key) {
  const [title,copy] = info[key];
  const content = `<p>${copy}</p>`+(key==='locale'?'<div class="row">English · USD '+icon('check')+'</div>':'');
  if (modal.open && $('.auth',modal)) {
    $('.inline-info',modal).innerHTML = `<strong>${title}</strong>${content}`;
  } else openDialog(title,content+'<button class="btn secondary wide" data-close>Done</button>');
}
function authForm(mode, inline=false) {
  const signup = mode==='signup';
  const prefix = inline?'hero':'dialog';
  const passwordHint = signup ? (MOCK ? 'Test password (8+ characters)' : 'At least 8 characters') : (MOCK ? 'Use a test password' : 'Enter password');
  return `<form class="auth" data-mode="${mode}" method="post">
    ${signup?`<label for="${prefix}-name">Full name</label>
    <div class="field">${icon('person')}<input id="${prefix}-name" name="name" autocomplete="name" maxlength="60" required placeholder="Your name"></div>`:''}
    <label for="${prefix}-email">Email address</label>
    <div class="field">${icon('mail')}<input id="${prefix}-email" type="email" autocomplete="email" name="email" maxlength="254" required placeholder="you@example.com" ${inline?'':'autofocus'}></div>
    <label for="${prefix}-password">Password</label>
    <div class="field">${icon('lock')}<input id="${prefix}-password" name="password" type="password" autocomplete="${signup?'new':'current'}-password" minlength="${signup?8:1}" required placeholder="${passwordHint}">
    <button type="button" class="eye" aria-label="Show password" aria-pressed="false" data-eye>${icon('eye')}</button></div>
    <div class="consent">
      ${signup?`<label><input type="checkbox" name="legal" required> I agree to the Terms and the Privacy Policy</label>
      <label><input type="checkbox" name="device" required> Allow the one-time device check (one account per person)</label>`:''}
      <div id="${prefix}-ts" class="ts" aria-label="Human check"></div>
    </div>
    <div class="form-status" role="status"></div>
    <button type="submit" class="btn primary wide">${signup?'Create free account':'Log in'} ${icon('arrow')}</button>
  </form>
  ${signup?`<p class="terms">By signing up, you agree to our <button data-info="terms">Terms</button> and <button data-info="privacy">Privacy Policy</button>.</p>`:''}
  <div class="inline-info" aria-live="polite"></div>
  <div class="switch">${signup?'Already have an account?':'New to QuantumFinAI?'} <button data-auth="${signup?'login':'signup'}">${signup?'Log in':'Sign up'}</button></div>
  ${MOCK&&!inline?'<button class="btn secondary wide" data-demo>Explore demo account</button><p class="demo-copy">Local demo · Use test credentials only.</p>':''}`;
}
function showAuth(mode, next) {
  destination = next || destination;
  openDialog(mode==='signup'?'Create your account':'Welcome back', authForm(mode));
  tsRender('dialog-ts');
}
async function submitAuth(form) {
  const submit = $('button[type="submit"]',form);
  const status = $('.form-status',form);
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  const signup = form.dataset.mode==='signup';
  const name = signup && form.elements.name ? form.elements.name.value.trim() : '';
  if (signup) {
    if (!name) { status.textContent='Enter your name.'; return; }
    if (form.elements.legal && !form.elements.legal.checked) { status.textContent='Please agree to the Terms and the Privacy Policy.'; return; }
    if (form.elements.device && !form.elements.device.checked) { status.textContent='Please allow the one-time device check.'; return; }
  }
  const intent = destination;
  const label = submit.innerHTML;
  submit.disabled = true;                       // state changes on the tap, before any network
  submit.innerHTML = signup ? 'Creating account…' : 'Logging in…';
  status.textContent = '';
  try {
    const account = await auth[signup?'signUp':'signIn'](email,password,name);
    form.reset();
    status.textContent = account ? '' : 'Check your inbox to confirm your email, then log in.';
    if (account) { enter(account,intent); applyPendingReferral(); }
  } catch (error) { status.textContent = error.message || 'Could not connect. Try again.'; }
  finally { submit.disabled = false; submit.innerHTML = label; }
}

// -------------------------------------------------------------- ADBLUEMEDIA
// Their offers arrive through our own function, which calls their feed server-side and
// already applies the member's 40% share, so the points on a card are exactly what the
// postback credits. Nothing is invented: if the call fails the list says so and hides.
const ADB = {offers:[], loaded:false, busy:false};
async function loadAdbOffers() {
  if (ADB.busy) return;
  ADB.busy = true;
  try {
    const headers = {'Content-Type':'application/json', apikey:CONFIG.SUPABASE_ANON_KEY};
    const token = user ? await tok() : '';
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(CONFIG.SUPABASE_URL.replace(/\/$/,'') + '/functions/v1/adbluemedia-offers', {method:'POST', headers, body:JSON.stringify({country:visitorCountry || ''})});
    const data = r.ok ? await r.json() : null;
    const list = data && Array.isArray(data.offers) ? data.offers : [];
    // A click only credits the member when their id travels in the link. The function
    // attaches it only for a signed-in member, so a member page never shows a link
    // without one: otherwise the offer is completed for nothing.
    ADB.tracked = Boolean(data && data.signed_in);
    // Their feed returns one destination per country, repeated across offers, so the same
    // page would fill several cards. Keep one card per destination.
    const seen = new Set();
    ADB.offers = list.filter(x => {
      const shape = String(x.url || '').replace(/[?&]o=[A-Za-z0-9]+/, '');
      if (!shape || seen.has(shape)) return false;
      seen.add(shape);
      return true;
    });
  } catch (_) { ADB.offers = []; }
  ADB.loaded = true;
  ADB.busy = false;
  paintAdb();
}
function adbCard(o) {
  const art = o.icon
    ? `<img class="adb-icon" src="${esc(o.icon)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : `<span class="adb-icon adb-fallback" aria-hidden="true">${esc(monogram(o.name))}</span>`;
  return `<article class="offer panel">
    <div class="card-body"><div class="adb-head">${art}<h3>${esc(o.name)}</h3></div>
    <p class="hint">${esc(o.anchor || o.conversion || '')}</p>
    <div class="between"><div>${points(o.points)}<span class="value">Your 40% share \u00b7 ${money(o.points)}</span></div>
    <a class="btn start" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Start</a></div></div></article>`;
}
function adbQuickCard(o) {
  const art = o.icon
    ? `<img class="quick-art" src="${esc(o.icon)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : `<span class="quick-art quick-fallback" aria-hidden="true">${esc(monogram(o.name))}</span>`;
  return `<article class="offer panel">
    <div class="quick-media">${art}</div>
    <div class="card-body"><h3>${esc(o.name)}</h3>
    <div class="between"><div>${points(o.points)}<span class="value">Your 40% share \u00b7 ${money(o.points)}</span></div>
    <a class="btn start" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Start</a></div></div></article>`;
}
function adbOverview() {
  return `<section class="section" id="overview-adb" hidden>
    <div class="section-head"><h2>Offers for you</h2><button class="text-link" data-go="offers">All offers ${icon('arrow')}</button></div>
    <div class="grid" id="overview-adb-list"></div></section>`;
}
function adbSection() {
  return `<section class="section" id="adb-section">
    <div class="section-head"><h2>AdBlueMedia offers</h2><span class="hint">Live from our partner, at ${count(POINTS_PER_USD)} points per $1 of partner reward. On AdBlueMedia offers your share is 40%, and that is the amount credited.</span></div>
    <div class="grid" id="adb-list"></div></section>`;
}
function paintAdb() {
  const member = document.getElementById('adb-list');
  const memberOffers = user && !ADB.tracked ? [] : ADB.offers;
  if (member) {
    member.innerHTML = memberOffers.length
      ? memberOffers.map(adbCard).join('')
      : (user && !ADB.tracked
        ? '<p class="hint">Sign in again to load offers that credit your account.</p>'
        : '<p class="hint">No offers available right now. Check back later.</p>');
  }
  const quick = document.getElementById('quick-start');
  const quickHost = document.getElementById('quick-start-grid');
  if (quick && quickHost) {
    quickHost.innerHTML = memberOffers.slice(0,4).map(adbQuickCard).join('');
    quick.hidden = !memberOffers.length;
  }
  const overview = document.getElementById('overview-adb');
  const overviewHost = document.getElementById('overview-adb-list');
  if (overview && overviewHost) {
    overviewHost.innerHTML = memberOffers.slice(0,4).map(adbCard).join('');
    overview.hidden = !memberOffers.length;
  }
  // Same offers on the public page. The section hides itself rather than show an empty shelf.
  const section = document.getElementById('public-offers');
  const publicHost = document.getElementById('public-adb');
  if (section && publicHost) {
    publicHost.innerHTML = ADB.offers.map(adbCard).join('');
    section.hidden = !ADB.offers.length;
  }
}

// ------------------------------------------------------------------ REFERRALS
// The programme runs in the database, not in this file. get_my_referral_summary returns the
// member's own code and what it has earned; apply_referral_code links a new account to the
// member who shared the link. A referral counts once the friend has earned the minimum, and
// the commission is paid out of our share: the friend's own points are never reduced.
const REF_KEY = 'qf:ref';
const REFERRAL = {code:'', pct:10, min:1000, total:0, pending:0, verified:0, earnings:0, recent:[], loaded:false, busy:false};
function captureRef() {
  try {
    const query = new URLSearchParams(location.search).get('ref');
    const hashed = /(?:^|[#&])ref=([A-Za-z0-9]{4,16})/.exec(location.hash);
    const code = String(query || (hashed ? hashed[1] : '') || '').trim().toUpperCase();
    if (code) localStorage.setItem(REF_KEY, code.slice(0,16));
  } catch (_) {}
}
function pendingRef() {
  try { return localStorage.getItem(REF_KEY) || ''; } catch (_) { return ''; }
}
async function applyPendingReferral() {
  const code = pendingRef();
  if (!code) return;
  try {
    const out = await rpcCall('apply_referral_code', {p_code: code});
    if (out && out.applied) { try { localStorage.removeItem(REF_KEY); } catch (_) {} }
    else if (out && out.reason) { notify(out.reason); }
  } catch (_) { /* the code stays stored, so a later sign-in can still try it */ }
}
async function loadReferral() {
  if (!user || REFERRAL.busy) return;
  REFERRAL.busy = true;
  const before = [REFERRAL.code, REFERRAL.total, REFERRAL.pending, REFERRAL.verified, REFERRAL.earnings].join('|');
  try {
    const out = await rpcCall('get_my_referral_summary');
    if (out && typeof out === 'object') {
      REFERRAL.code = out.code || '';
      REFERRAL.pct = Number(out.commission_pct ?? 10);
      REFERRAL.min = Number(out.min_earned_pts ?? 1000);
      REFERRAL.total = Number(out.total || 0);
      REFERRAL.pending = Number(out.pending || 0);
      REFERRAL.verified = Number(out.verified || 0);
      REFERRAL.earnings = Number(out.earnings_points || 0);
      REFERRAL.recent = Array.isArray(out.recent) ? out.recent : [];
      REFERRAL.loaded = true;
    }
  } catch (_) { /* the page keeps its honest empty state rather than a made-up number */ }
  REFERRAL.busy = false;
  const after = [REFERRAL.code, REFERRAL.total, REFERRAL.pending, REFERRAL.verified, REFERRAL.earnings].join('|');
  if (activePage === 'refer' && before !== after) renderPage('refer', false);
}
const refLink = code => 'https://quantumfinai.me/?ref=' + encodeURIComponent(code || '');
async function copyRef() {
  if (!REFERRAL.code) { notify('Your code is still loading'); return; }
  const link = refLink(REFERRAL.code);
  try { await navigator.clipboard.writeText(link); notify('Referral link copied'); }
  catch (_) {
    const field = document.getElementById('ref-link');
    if (field) { field.focus(); field.select(); }
    notify('Select the link and copy it');
  }
}
async function shareRef() {
  if (!REFERRAL.code) { notify('Your code is still loading'); return; }
  const link = refLink(REFERRAL.code);
  if (navigator.share) {
    try { await navigator.share({title:'QuantumFinAI', text:'Join me on QuantumFinAI and earn rewards for your time.', url:link}); return; }
    catch (_) { /* they closed the share sheet: fall through to copying */ }
  }
  copyRef();
}
function refStatus(row) {
  if (row.status === 'verified') return 'Earning for you';
  if (row.status === 'rejected') return 'Not counted';
  return 'Waiting for the first ' + count(REFERRAL.min) + ' pts';
}
function refCard() {
  return `<button class="panel ref-card" data-go="refer">${icon('gift')}<span class="ref-card-body"><strong>Earn ${REFERRAL.pct}% of what your friends earn</strong><small>Share your link. Their share stays exactly as it is.</small></span>${icon('arrow')}</button>`;
}
function refer() {
  const link = refLink(REFERRAL.code);
  const rows = REFERRAL.recent.map(row => `<div class="row">${icon('person')}<div>${esc(row.alias || 'Member')}<small>${esc(String(row.created_at || '').slice(0,10))} · ${esc(refStatus(row))}</small></div><strong>${row.earned_points ? count(row.earned_points) + ' pts' : '—'}</strong></div>`).join('');
  return `<div class="refer-layout">
    <section class="panel ref-hero">
      <h2>${icon('gift')}Earn ${REFERRAL.pct}% of what your friends earn</h2>
      <p>Share your link. When a friend joins with it and starts earning, you get ${REFERRAL.pct}% of their points as a separate credit. Their share does not change: the commission is paid out of our side, not out of theirs.</p>
      <p class="hint">Your code</p>
      <div class="code-box"><code id="ref-code">${esc(REFERRAL.code || 'Loading…')}</code><button class="btn secondary" data-copy-ref>${icon('copy')}Copy link</button></div>
      <label for="ref-link">Your link</label>
      <div class="field"><input id="ref-link" type="text" readonly value="${esc(link)}"></div>
      <button class="btn primary wide" data-share-ref>${icon('share')}Share your link</button>
      <p class="hint" id="ref-status" role="status"></p>
    </section>
    <div class="stats">
      <div class="panel"><h3>${icon('person')}Friends joined</h3><strong>${count(REFERRAL.total)}</strong><div>${count(REFERRAL.pending)} waiting</div></div>
      <div class="panel"><h3>${icon('checkCircle')}Earning for you</h3><strong>${count(REFERRAL.verified)}</strong><div>past ${count(REFERRAL.min)} pts</div></div>
      <div class="panel"><h3>${icon('coin')}Commission earned</h3><strong>${count(REFERRAL.earnings)} pts</strong><div>${money(REFERRAL.earnings)}</div></div>
    </div>
    <section class="panel history"><h2>Your referrals</h2>${rows || '<p>No friends yet. Share your link and they will show up here.</p>'}</section>
    <section class="panel"><h2>How it works</h2><ol class="ref-steps">
      <li>Send your link to someone who wants to earn rewards for surveys, apps and games.</li>
      <li>They create an account and their code is linked. That has to happen within 24 hours of sign-up.</li>
      <li>Once they have earned ${count(REFERRAL.min)} pts the referral counts, and each later earning credits you ${REFERRAL.pct}%.</li>
      <li>The commission lands in your balance as its own entry and withdraws under the same rules as any other earning. If one of their earnings is reversed, the commission on it is reversed with it.</li>
    </ol></section>
    <button class="text-link" data-go="overview">Back to overview</button>
  </div>`;
}
function refStyles() {
  if (document.getElementById('ref-css')) return;
  const style = document.createElement('style');
  style.id = 'ref-css';
  style.textContent = `
.ref-card{display:flex;align-items:center;gap:14px;width:100%;text-align:left;margin-top:var(--gap);cursor:pointer;color:var(--text);font:inherit;background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 16%,var(--panel)),var(--panel));border:1px solid var(--edge)}
.ref-card>svg:first-child{color:var(--accent-2);flex:none;width:26px;height:26px}
.ref-card-body{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
.ref-card-body strong{font-size:16px;letter-spacing:-.01em}
.ref-card-body small{color:var(--body);font-size:13px;line-height:1.4}
.ref-card>svg:last-child{flex:none;color:var(--body)}
.ref-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);color:var(--text);font:inherit;padding:14px 0;cursor:pointer}
.ref-row>div{flex:1;min-width:0}
.ref-row small{display:block;color:var(--body);font-size:13px}
.refer-layout{display:grid;gap:var(--gap)}
.ref-hero h2{display:flex;align-items:center;gap:10px;font-size:20px}
.ref-hero h2 .icon{width:24px;height:24px;color:var(--accent-2);flex:none}
.ref-hero>p{color:var(--body);font-size:14px;line-height:1.55;margin:8px 0}
.ref-hero .hint{margin:14px 0 4px}
.code-box{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border:1px dashed var(--edge);border-radius:var(--small-radius);background:var(--faint);margin-bottom:14px}
.code-box code{font-size:19px;font-weight:700;letter-spacing:.18em;color:var(--text)}
.code-box .btn{flex:none}
.ref-steps{margin:10px 0 0;padding-left:20px;display:grid;gap:8px;color:var(--body);font-size:14px;line-height:1.55}
.ref-steps li::marker{color:var(--accent-2);font-weight:700}
.fee-line{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;color:var(--body);margin:2px 0 12px}
.fee-line strong{color:var(--text);font-size:14px}
.req-item{padding:14px 0;border-top:1px solid var(--line)}
.req-item:first-of-type{border-top:0;padding-top:4px}
.req-item small{display:block;color:var(--body);font-size:13px;margin-top:2px}
.req-item strong{white-space:nowrap;color:var(--accent-2)}
.req-actions{display:flex;align-items:center;gap:14px;margin-top:10px}
.req-actions .btn{padding:8px 14px;font-size:13px}
.nowrap{white-space:nowrap}
.quick-media{display:block;width:100%;aspect-ratio:5/3;overflow:hidden;background:var(--raised)}
.track.rot{animation:none;width:100%;min-width:0}
.track.rot>div{display:block;width:100%;padding:0}
.track.rot span{display:none;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.track.rot span.on{display:flex}
.quick-art{width:100%;height:100%;object-fit:cover;display:block;background:var(--raised)}
.quick-fallback{display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:700;color:var(--body);background:var(--raised)}
.adb-head{display:flex;align-items:center;gap:12px;margin-bottom:8px}
.adb-icon{width:46px;height:46px;border-radius:12px;object-fit:cover;flex:none;background:var(--raised)}
.adb-fallback{display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--body)}
.adb-head h3{margin:0;font-size:14px;line-height:1.3;min-width:0;overflow-wrap:anywhere}
.adb-head .adb-tag{margin-bottom:4px}
.adb-tag{display:inline-block;font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--accent-2);background:var(--wash);border:1px solid var(--edge);border-radius:999px;padding:3px 9px;margin-bottom:8px}
.refer-layout .stats>*:nth-child(3){grid-column:1/-1}
@media(max-width:520px){.ref-hero h2{font-size:18px}.code-box code{font-size:17px;letter-spacing:.14em}}
`;
  document.head.append(style);
}

function uiStyles() {
  if (document.getElementById('ui-css')) return;
  const style = document.createElement('style');
  style.id = 'ui-css';
  style.textContent = `
.side-more{display:grid;gap:2px;margin-top:8px;padding-top:10px;border-top:1px solid var(--line)}
.side-more button{display:flex;align-items:center;gap:10px;background:none;border:0;color:var(--body);font:inherit;font-size:14px;padding:10px 12px;border-radius:10px;cursor:pointer;text-align:left;width:100%}
.side-more button:hover{background:var(--faint);color:var(--text)}
.side-more .icon{width:18px;height:18px;flex:none}
.more-row{display:flex;gap:10px;margin-top:var(--gap)}
.more-row button{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;padding:12px 10px;border-radius:var(--small-radius);border:1px solid var(--edge);background:var(--panel);color:var(--text);font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.more-row button:hover{border-color:var(--accent-2)}
.more-row .icon{width:18px;height:18px;color:var(--accent-2);flex:none}
a.ref-row{text-decoration:none;color:var(--text)}
a.ref-row:hover{color:var(--accent-2)}
.settings .panel{margin-top:14px}
.danger-zone{margin-top:var(--gap);border-color:color-mix(in srgb, #f43f5e 40%, var(--edge))}
.danger-zone h2{display:flex;align-items:center;gap:10px;font-size:17px;color:#ff8494}
.danger-zone h2 .icon{width:20px;height:20px;flex:none}
.danger-zone .hint{margin:6px 0 12px}
.promo-grid{display:grid;gap:var(--gap);grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.promo-card{padding:16px 18px}
.promo-card h2{display:flex;align-items:center;gap:10px;font-size:17px;margin:0 0 8px}
.promo-card h2 .icon{width:20px;height:20px;color:var(--accent-2);flex:none}
.promo-card .empty-claim{color:var(--body);font-size:14px;line-height:1.5;margin:0 0 10px}
.ach{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line)}
.ach:first-of-type{border-top:0}
.ach .icon{width:20px;height:20px;flex:none;color:var(--body);margin-top:2px}
.ach.done .icon{color:var(--accent-2)}
.ach>div{flex:1;min-width:0;font-size:14px}
.ach small{display:block;color:var(--body);font-size:13px;margin-top:2px;line-height:1.45}
.ach strong{white-space:nowrap;color:var(--accent-2);font-size:13px}
`;
  document.head.append(style);
}

function cover(o) {
  return `<svg viewBox="0 0 360 216" class="cover${o.id>=8?' variant':''}" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><use href="#art-${o.art}"/></svg>`;
}
function done(o) { return profile?.history.some(e=>e.offer===o.id && e.status==='recorded'); }
function offerCard(o, slide=false) {
  const label = done(o)?'Earned':profile?.started.includes(o.id)?'Resume':'Start';
  return `<article class="offer panel" ${slide?`aria-roledescription="slide" aria-label="${o.id+1} of 8"`:''}>
    <div class="art">${cover(o)}<span class="network">${o.partner}</span>
    <span class="devices" title="${o.device}">${o.device!=='Desktop'?icon('phone'):''}${o.device!=='Mobile'?icon('desktop'):''}<span class="sr">${o.device}</span></span></div>
    <div class="card-body"><h3>${o.name}</h3>
    <div class="between"><div>${points(o.points)}<span class="value">${money(o.points)}</span></div>
    <button class="btn start" data-offer="${o.id}" aria-label="${label} ${o.name}">${label}</button></div></div></article>`;
}
function showOffer(id) {
  const o = offers[id];
  if (!o) return;
  const started = profile?.started.includes(id);
  const action = !user?`<button class="btn primary wide" data-join-offer="${id}">Sign up to start ${icon('arrow')}</button><button class="btn secondary wide" data-login-offer="${id}">Log in</button>`:
    done(o)?'<button data-close class="btn secondary wide">Reward recorded · Done</button>':
    !MOCK?`<button class="btn primary wide" data-wall="${o.network}">Open partner wall ${icon('upRight')}</button>`:
    started?`<button class="btn primary wide" data-complete="${id}">Confirm demo completion ${icon('check')}</button>`:
    `<button class="btn primary wide" data-start="${id}">Start offer ${icon('arrow')}</button>`;
  openDialog(o.name, `<div class="detail-art">${cover(o)}</div><div class="between">${points(o.points)}<strong>${money(o.points)}</strong></div>
    <p>${o.partner} · ${o.category} · ${o.device}</p><h3>${done(o)?'Completed':'Your task'}</h3><p>${o.task}</p>
    ${user && MOCK && !done(o)?`<p class="hint">${started?'Offer started. Simulate a verified partner response below.':'Demo offer · Starting an offer does not credit points.'}</p>`:''}${action}`);
}
function completeDemo(id) {
  const o = offers[id];
  if (!MOCK || !user || !o || !profile.started.includes(id) || done(o)) return;
  profile.history.unshift({day:today(), offer:id, title:o.name, points:o.points, status:'recorded'});
  profile.read=false;
  save();
  modal.close();
  updateShell();
  if (activePage==='offers') filterOffers();
  else renderPage(activePage,false);
  notify(`Demo completion · +${count(o.points)} points`);
}
function openOfferWall(id) {
  const wall = OFFERWALLS.find(w=>w.id===id);
  if (!wall) return;
  if (user && /^https:\/\//i.test(wall.iframeUrl)) {
    openDialog(wall.name,`<iframe title="${wall.name} offers" sandbox="allow-forms allow-scripts allow-popups" referrerpolicy="no-referrer" src="${esc(wall.iframeUrl)}"></iframe>`,'large');
    return;
  }
  if (!MOCK && user) return openDialog(wall.name,'<p>This partner is not connected yet.</p><button class="btn secondary wide" data-close>Back to offers</button>');
  openDialog(wall.name+' offers', `<div class="grid wall-list">${offers.filter(o=>o.network===id).map(o=>offerCard(o)).join('')}</div>`,'large');
}

function picker(id,label,opts) {
  return `<label class="select" style="min-width:120px;flex:0 0 auto"><span class="sr">${label}</span><select name="${id}" aria-label="${label}" style="min-width:120px">${opts.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select>${icon('down')}</label>`;
}
function countryPanel() {
  return `<div class="empty panel">${icon('globe')}<h3>We couldn't confirm your country</h3><p>Offers are matched to the country you browse from. Allow the check to run, or reload the page, and they will appear.</p></div>`;
}
function catalog() {
  const choices = arr => arr.map(v=>[v,v]);
  return `<div class="filter-bar" style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
    <button class="btn secondary" data-filters style="width:100%;justify-content:center">${icon('search')} Search &amp; filters</button>
  </div>
  <div class="between result-count"><span role="status"></span><button class="text-link" data-reset>Reset filters</button></div>
  <div class="grid catalog-grid"></div><div class="center more"></div>
  ${adbSection()}
  `;
}
let limit = 8;
const FILTERS = {q:'', network:'', category:'', device:'', sort:''};
function filterSheet(){
  const choices = arr => arr.map(v=>[v,v]);
  openDialog('Search & filters', `<form id="filter-form" class="filters">
    <label class="field">${icon('search')}<input name="q" type="search" placeholder="Search partners…" aria-label="Search catalog" maxlength="80" value="${esc(FILTERS.q)}"></label>
    ${picker('network','Network',[['','All networks'],...OFFERWALLS.map(w=>[w.id,w.name])])}
    ${picker('sort','Sort partners',[['','Featured'],['high','Reward ↓'],['low','Reward ↑']])}
    <button class="btn primary wide" type="submit">Show results</button>
  </form>`,'');
  const form = $('#filter-form');
  form.elements.network.value = FILTERS.network;
  form.elements.sort.value = FILTERS.sort;
  form.addEventListener('submit', e => {
    e.preventDefault();
    Object.assign(FILTERS, {q:form.elements.q.value, network:form.elements.network.value, sort:form.elements.sort.value});
    modal.close();
    filterOffers(true);
  });
}
function filterOffers(reset=false) {
  if (!$('.catalog-grid')) return;
  if (reset) limit = 8;
  const {q,network,category,device,sort} = FILTERS;
  if (!MOCK) {
    const walls = (LIVE.partners || []).filter(p => !ownSectionPartner(p.name)).filter(p => !q.trim() || (p.name+' '+(p.description||'')).toLowerCase().includes(q.trim().toLowerCase()));
    const grid = $('.catalog-grid');
    if (grid) grid.innerHTML = walls.length ? walls.map(wallCard).join('')
      : `<div class="empty panel">${icon('grid')}<h3>No partner walls are live right now</h3><p>New walls appear here the moment a partner goes live. Nothing is shown until then.</p></div>`;
    const countEl = $('.result-count span');
    if (countEl) countEl.textContent = `${walls.length} partner wall${walls.length===1?'':'s'}`;
    return;
  }
  const results = offers.filter(o=>(!network||network===o.network)&&(!category||category===o.category)&&
    (!device||o.device==='All devices'||device===o.device)&&
    [o.name,o.category,o.partner,o.task].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  if (sort) results.sort((a,b)=>sort==='low'?a.points-b.points:b.points-a.points);
  $('.catalog-grid').innerHTML = (!visitorCountry ? countryPanel() : '') + (results.slice(0,limit).map(o=>offerCard(o)).join('') || (visitorCountry ? '' : '')) ||
    `<div class="empty panel">${icon('search')}<h3>No matching offers</h3><p>Try another search or a different device.</p><button class="btn secondary" data-reset>Clear filters</button></div>`;
  $('.result-count span').textContent = `Showing ${Math.min(results.length,limit)} of ${results.length} offers`;
  $('[data-reset]').disabled = ![q,network,category,device,sort].some(Boolean);
  $('.more').innerHTML = results.length>limit?'<button class="btn secondary" data-more>Load more '+icon('down')+'</button>':'';
}
function records() {
  const rows = [...profile.requests.map(r=>({...r,debit:true})),...credited()].sort((a,b)=>b.day.localeCompare(a.day));
  return `<section class="panel history"><h2>Recent activity</h2>${rows.slice(0,10).map(r=>`<div class="row">${icon(r.debit?'wallet':'checkCircle')}<div>${esc(r.title)}<small>${esc(r.day)} · ${r.debit ? (MOCK?'Demo request':(REQ_STATUS[r.status]||'Requested')) : 'Recorded'}</small></div><strong>${r.debit?'−':'+'}${count(r.points)} pts</strong></div>`).join('')||'<p>No activity recorded yet.</p>'}</section>`;
}
// Overview: the walls we can actually credit, with the member's own tracked link. Hidden
// while none of the live partners has one, so the page never shows a dead tile. Called when
// the overview renders and again whenever the live partners refresh.
function paintOverviewWalls() {
  const host = document.getElementById('overview-walls');
  const grid = document.getElementById('overview-walls-grid');
  if (!host || !grid) return;
  const walls = (LIVE.partners || []).filter(p => hasWallUrl(p.name));
  grid.innerHTML = walls.map(wallCard).join('');
  host.hidden = !walls.length;
}

function overview() {
  const days = streak();
  const earned = total(credited().filter(r=>r.day===today()));
  // No invented catalogue: Quick start fills from the real AdBlueMedia offers once they
  // arrive, and stays hidden when there are none for this visitor.
  return `<div class="stats">
    <div class="panel total"><h3>${icon('wallet')}Available balance</h3>${points(balance())}<div class="between">${money(balance())}<button class="text-link" data-go="cashout">Cash out ${icon('arrow')}</button></div></div>
    <div class="panel"><h3>${icon('bolt')}Earned today</h3>${points(earned)}<div>${money(earned)}</div></div>
    <div class="panel"><h3>${icon('flame')}Earning streak</h3><strong>${days} day${days===1?'':'s'}</strong><div class="streak">${repeat(7,i=>`<span class="${i<days?'on':''}"></span>`)}</div></div>
  </div>
  <div class="more-row"><button data-go="surveys">${icon('list')}Surveys</button><button data-go="promotions">${icon('crown')}Promotions</button></div>
  ${refCard()}
  <section class="section" id="overview-walls" hidden>
    <div class="section-head"><h2>Offerwalls</h2><button class="text-link" data-go="offers">All offers ${icon('arrow')}</button></div>
    <p class="hint">Each wall shows the partner's full reward, ${count(POINTS_PER_USD)} points per $1. Your ${shareLabel} share is what lands in your balance.</p>
    <div class="grid" id="overview-walls-grid"></div>
  </section>
  <section class="section" id="quick-start" hidden>
    <div class="section-head"><h2>Quick start</h2><button class="text-link" data-go="offers">All offers ${icon('arrow')}</button></div>
    <div class="grid" id="quick-start-grid"></div>
  </section>${records()}`;
}

// INTEGRATION: CASHOUT REQUESTS
// A real request needs a server-side balance check, a verified destination,
// and an idempotent debit. Demo requests never leave this browser.
function cashout() {
  return `<div class="cash-layout"><fieldset><legend>Choose a withdrawal method</legend>
    <div class="methods">${WITHDRAW_METHODS.map((m,i)=>`<label class="panel method">
      <input type="radio" name="method" value="${m.id}" ${!i?'checked':''}>
      ${paymentMark(m.mark||m.id)}<strong>${m.label}</strong><small>Min. ${money(m.minPoints)}</small><small>${m.processing}</small></label>`).join('')}</div>
    </fieldset>
    <form id="withdraw" class="panel"><h2>Withdrawal</h2>
      <div class="between">Available ${points(balance())}</div>
      <label for="amount">Amount in USD</label><div class="field"><span>$</span><input type="number" inputmode="decimal" id="amount" step="0.01" required placeholder="0.00" aria-describedby="threshold converted">
      <button class="text-link" type="button" data-max>Max</button></div>
      <div id="converted" aria-live="polite"></div>
      <div id="fees" class="fee-line" aria-live="polite"></div>
      <label for="destination">Payout address or account</label>
      <div class="field"><input id="destination" name="destination" type="text" maxlength="120" required placeholder="${MOCK?'Demo destination':'Where should we send it?'}"></div>
      <p id="threshold"></p><p>${money(POINTS_PER_USD)} = ${count(POINTS_PER_USD)} points</p>
      <button class="btn primary wide" type="submit">Request cashout ${icon('arrow')}</button>
      <p class="hint">${MOCK?'Demo only. No money will be sent.':'Live withdrawals require a connected payout service.'}</p>
    </form></div>${requestsPanel()}${records()}`;
}
// A member can still cancel a request while it is waiting for review, which puts the
// points straight back on the balance. Once review starts the controls disappear: we
// cannot promise a refund at that point, so the page does not offer one.
const REQ_STATUS = {requested:'Waiting for review', under_review:'Under review', approved:'Approved', paid:'Paid', rejected:'Rejected', cancelled:'Cancelled'};
function requestsPanel() {
  const rows = (profile.requests || []).filter(r=>r.status && r.status!=='cancelled').slice(0,6);
  if (!rows.length) return '';
  return `<section class="panel history" id="requests"><h2>Your requests</h2>${rows.map(r=>`<article class="req-item">
    <div class="between"><div>${esc((WITHDRAW_METHODS.find(m=>m.id===r.method)||{}).label || r.title)}<small>${esc(r.day)} · ${esc(REQ_STATUS[r.status]||r.status)}${r.fee?` · <span class="nowrap">fee ${money(r.fee)}</span>`:''}</small></div>
    <strong>${money(r.net ?? r.points)}</strong></div>
    ${r.status==='requested' && r.id ? `<div class="req-actions"><button class="btn secondary" data-cancel-req="${esc(r.id)}">Cancel</button><button class="text-link" data-change-req="${esc(r.id)}">Change amount</button></div>` : ''}
  </article>`).join('')}</section>`;
}
function cancelRequest(id) {
  const r = (profile.requests||[]).find(x=>String(x.id)===String(id));
  if (!r) return;
  openDialog('Cancel this request?', `<p>${esc(r.title)} · ${money(r.points)} requested on ${esc(r.day)}.</p><p>Cancelling puts ${count(r.points)} points back on your balance straight away.</p>
    <button class="btn primary wide" data-cancel-now="${esc(id)}">Cancel the request</button><button class="btn secondary wide" data-close>Keep it</button>`);
}
function changeRequest(id) {
  const r = (profile.requests||[]).find(x=>String(x.id)===String(id));
  if (!r) return;
  openDialog('Change this request?', `<p>${esc(r.title)} · ${money(r.points)} requested on ${esc(r.day)}.</p><p>The request is cancelled and the points go back to your balance, then the form is filled in with the same method so you can send a new amount.</p>
    <button class="btn primary wide" data-change-now="${esc(id)}">Cancel and change it</button><button class="btn secondary wide" data-close>Leave it</button>`);
}
async function cancelNow(id, thenChange) {
  try {
    await rpcCall('cancel_withdrawal', {p_id:id});
    if (modal.open) modal.close();
    const r = (profile.requests||[]).find(x=>String(x.id)===String(id));
    await loadMember();
    renderPage('cashout', false);
    if (thenChange && r) {
      const radio = document.querySelector(`input[name="method"][value="${r.method}"]`);
      if (radio) radio.checked = true;
      const amount = document.getElementById('amount');
      if (amount) amount.value = (r.points / POINTS_PER_USD).toFixed(2);
      const destination = document.getElementById('destination');
      if (destination && r.destination) destination.value = r.destination;
      updateAmount();
      document.getElementById('withdraw')?.scrollIntoView({behavior:reduced.matches?'instant':'smooth', block:'start'});
      notify('Cancelled. Change the amount and send it again.');
    } else {
      notify('Request cancelled. Your points are back.');
    }
  } catch (e) {
    notify(e.message || 'Could not cancel that request');
  }
}
function payoutData() {
  const m = WITHDRAW_METHODS.find(m=>m.id===$('input[name="method"]:checked').value);
  const amount = $('#amount').valueAsNumber;
  return {m,pts:Number.isFinite(amount)?toPoints(amount):0};
}
function updateAmount() {
  const {m,pts} = payoutData();
  const input = $('#amount');
  input.min = m.minPoints/POINTS_PER_USD;
  input.max = balance()/POINTS_PER_USD;
  $('#threshold').textContent = `${m.label} · ${count(m.minPoints)} points minimum (${money(m.minPoints)})`;
  const error = pts>balance()?'Insufficient points':pts<m.minPoints && input.value?'Below minimum':input.validity.stepMismatch?'Use whole cents':'';
  $('#converted').textContent = `${count(Math.max(0,pts))} points${error?' · '+error:''}`;
  const feeLine = $('#fees');
  if (feeLine) {
    const fee = Math.floor(Math.max(0,pts) * (m.fee||0) / 100);
    feeLine.innerHTML = m.fee
      ? `<span>Fee ${m.fee}% · ${money(fee)}</span><strong>You receive ${money(Math.max(0,pts)-fee)}</strong>`
      : `<span>No fee on this method</span><strong>You receive ${money(Math.max(0,pts))}</strong>`;
  }
  $('#withdraw [type="submit"]').disabled = !pts || !!error || !input.validity.valid;
}
function reviewRequest() {
  const {m,pts} = payoutData();
  const destination = $('#destination') ? $('#destination').value.trim() : '';
  if (!Number.isSafeInteger(pts) || pts<m.minPoints || pts>balance()) return;
  if (!destination) { notify('Enter where the payout should go'); return; }
  const fee = Math.floor(pts * (m.fee||0) / 100);
  openDialog(MOCK?'Review demo cashout':'Review your request',`<p>Request ${money(pts)} via ${m.label} for ${count(pts)} points, sent to <strong>${esc(destination)}</strong>?</p><p>${fee?`Fee ${m.fee}% (${money(fee)}). You receive ${money(pts-fee)}.`:`No fee. You receive ${money(pts)}.`}</p><p>${MOCK?'No funds will be transferred.':'Your request is recorded and reviewed before it is paid.'}</p>
    <button class="btn primary wide" data-confirm="${pts}" data-method="${m.id}" data-destination="${esc(destination)}">${MOCK?'Confirm demo request':'Confirm request'}</button><button data-close class="btn secondary wide">Cancel</button>`);
}
async function confirmRequest(button) {
  const {m,pts} = payoutData();
  if (button.disabled || m.id!==button.dataset.method || pts!==Number(button.dataset.confirm) || pts<m.minPoints || pts>balance()) return;
  button.disabled=true;
  if (!MOCK) {
    try {
      const id = await rpcCall('request_withdrawal', {p_method:m.id, p_points:pts, p_destination:JSON.stringify({recipient:button.dataset.destination||'', region:''})});
      modal.close();
      await loadMember();
      renderPage('cashout', false);
      notify(id ? 'Withdrawal requested · '+money(pts)+' via '+m.label : 'Request sent for review');
    } catch (e) {
      button.disabled=false;
      notify(e.message || 'Could not record the request');
    }
    return;
  }
  profile.requests.unshift({points:pts,title:m.label+' cashout',day:today()});
  profile.read=false;
  save();
  modal.close();
  updateShell();
  renderPage('cashout', false);
  notify(`Demo request recorded · ${money(pts)} via ${m.label}`);
}
// One row per control. Each is stored on the member's own row and applied by the database
// functions that build the public lists, so a change takes effect on the next refresh.
const PRIVACY_ROWS = [
  ['private_profile','Private profile','Turns every control below on at once. You still see your own account in full.'],
  ['hide_earnings','Hide my earnings','Your credited rewards are left out of the public activity strip.'],
  ['hide_withdrawals','Hide my withdrawals','Your cashouts are left out of the public activity strip.'],
  ['hide_activity','Hide all my activity','Nothing of yours appears in the public activity strip.'],
  ['hide_from_leaderboard','Keep me off the leaderboard','Your entry is removed from the weekly leaders.'],
  ['use_alias','Show me under an alias','Public lists show an anonymous alias instead of a name.']
];
const PRIVACY = {private_profile:false, hide_earnings:false, hide_withdrawals:false, hide_activity:false, hide_from_leaderboard:false, use_alias:true, loaded:false};
async function privacyRpc(name, body){
  return fetch(CONFIG.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/'+name, {
    method:'POST', headers:{'Content-Type':'application/json', apikey:CONFIG.SUPABASE_ANON_KEY, Authorization:'Bearer '+(await tok())}, body: JSON.stringify(body||{})
  });
}
async function loadPrivacy(){
  if (!user) return;
  try {
    const r = await privacyRpc('my_privacy', {});
    if (r.ok) {
      const saved = await r.json();
      if (saved && typeof saved === 'object') Object.assign(PRIVACY, saved);
      PRIVACY.loaded = true;
    }
  } catch (e) { /* keep the defaults and say nothing */ }
  $$('[data-privacy]').forEach(box => { if (box.dataset.privacy in PRIVACY) box.checked = !!PRIVACY[box.dataset.privacy]; });
}
async function savePrivacy(key, value){
  const status = document.getElementById('privacy-status');
  PRIVACY[key] = !!value;
  if (key === 'private_profile' && value) { PRIVACY.hide_earnings = PRIVACY.hide_withdrawals = PRIVACY.hide_activity = PRIVACY.hide_from_leaderboard = true; }
  try {
    const r = await privacyRpc('set_my_privacy', {p_settings: PRIVACY});
    if (!r.ok) throw new Error('save failed');
    const saved = await r.json();
    if (saved && typeof saved === 'object') Object.assign(PRIVACY, saved);
    if (status) status.textContent = 'Saved.';
    $$('[data-privacy]').forEach(box => { if (box.dataset.privacy in PRIVACY) box.checked = !!PRIVACY[box.dataset.privacy]; });
    loadLive();
  } catch (e) {
    PRIVACY[key] = !value;
    const box = document.querySelector('[data-privacy="'+key+'"]');
    if (box) box.checked = !value;
    if (status) status.textContent = 'Could not save that setting. Try again in a moment.';
  }
}

// ------------------------------------------------------------------ ACCOUNT DETAILS
// The display name lives on the auth user, which is what the account page and every
// public list read. my_privacy_correct writes it there; nothing is stored only in the
// browser any more.
async function saveName(form){
  const input = $('#name');
  const status = document.getElementById('profile-status');
  const name = (input?.value || '').trim();
  if (!name) { input?.focus(); return notify('Enter a display name'); }
  const button = form.querySelector('button[type="submit"], button');
  if (button) button.disabled = true;
  if (status) status.textContent = '';
  try {
    if (!MOCK) {
      const r = await privacyRpc('my_privacy_correct', {p_name: name});
      if (!r.ok) { const e = await r.json().catch(()=>({})); throw Error(e.message || e.hint || 'Could not save the name'); }
    }
    profile.name = name;
    save();
    updateShell();
    renderPage('account', false);
    notify('Name saved');
  } catch (e) {
    if (status) status.textContent = e.message || 'Could not save the name. Try again in a moment.';
  } finally { if (button) button.disabled = false; }
}
function changeEmailDialog(){
  openDialog('Change your email', `<form id="email-form">
    <p class="hint">We send a confirmation link to your current address and to the new one. Your sign-in email changes once both are confirmed.</p>
    <label for="new-email">New email address</label>
    <div class="field"><input id="new-email" type="email" maxlength="254" required value="${esc(user?.email||'')}" autofocus></div>
    <div class="form-status" role="status" id="email-status"></div>
    <button class="btn primary wide" type="submit">Send confirmation links</button>
    <button class="btn secondary wide" type="button" data-close>Cancel</button></form>`);
}
async function saveEmail(button){
  const input = document.getElementById('new-email');
  const status = document.getElementById('email-status');
  const email = (input?.value || '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { if (status) status.textContent = 'Enter a valid email address.'; return; }
  if (email.toLowerCase() === String(user?.email||'').toLowerCase()) { if (status) status.textContent = 'That is already your email address.'; return; }
  if (MOCK) { if (status) status.textContent = 'Demo mode: no email was sent.'; return; }
  button.disabled = true;
  if (status) status.textContent = 'Sending…';
  try {
    const base = CONFIG.SUPABASE_URL.replace(/\/$/,'');
    const r = await fetch(base + '/auth/v1/user', {
      method:'PUT',
      headers:{'Content-Type':'application/json', apikey:CONFIG.SUPABASE_ANON_KEY, Authorization:'Bearer ' + (await tok())},
      body: JSON.stringify({email})
    });
    const d = await r.json().catch(()=>({}));
    if (!r.ok) throw Error(d.msg || d.message || d.error_description || 'Could not start the change');
    if (status) status.textContent = 'Confirmation links sent. Open both inboxes; the change applies once they are confirmed.';
  } catch (e) {
    if (status) status.textContent = e.message || 'Could not start the change.';
  } finally { button.disabled = false; }
}
function changePasswordDialog(){
  openDialog('Change your password', `<form id="password-form">
    <label for="new-password">New password</label>
    <div class="field"><input id="new-password" type="password" autocomplete="new-password" minlength="8" required autofocus></div>
    <label for="confirm-password">Repeat the new password</label>
    <div class="field"><input id="confirm-password" type="password" autocomplete="new-password" minlength="8" required></div>
    <p class="hint">At least 8 characters. You stay signed in on this device.</p>
    <div class="form-status" role="status" id="password-status"></div>
    <button class="btn primary wide" type="submit">Change password</button>
    <button class="btn secondary wide" type="button" data-close>Cancel</button></form>`);
}
async function savePassword(button){
  const first = document.getElementById('new-password');
  const second = document.getElementById('confirm-password');
  const status = document.getElementById('password-status');
  const password = first?.value || '';
  if (password.length < 8) { if (status) status.textContent = 'Use at least 8 characters.'; return; }
  if (password !== (second?.value || '')) { if (status) status.textContent = 'The two passwords do not match.'; return; }
  if (MOCK) { if (status) status.textContent = 'Demo mode: the password was not changed.'; return; }
  button.disabled = true;
  if (status) status.textContent = 'Saving…';
  try {
    const base = CONFIG.SUPABASE_URL.replace(/\/$/,'');
    const r = await fetch(base + '/auth/v1/user', {
      method:'PUT',
      headers:{'Content-Type':'application/json', apikey:CONFIG.SUPABASE_ANON_KEY, Authorization:'Bearer ' + (await tok())},
      body: JSON.stringify({password})
    });
    const d = await r.json().catch(()=>({}));
    if (!r.ok) throw Error(d.msg || d.message || d.error_description || 'Could not change the password');
    first.value = second.value = '';
    if (status) status.textContent = 'Password changed. Use it next time you sign in.';
  } catch (e) {
    if (status) status.textContent = e.message || 'Could not change the password.';
  } finally { button.disabled = false; }
}
// Erasing the account runs in the database (my_privacy_delete): it anonymises the ledger,
// claims, withdrawals and postbacks, then deletes the member row and the auth user. The
// page only asks for the word and clears what this browser kept.
function deleteAccountDialog(){
  const waiting = (profile?.requests || []).filter(r => ['requested','under_review','approved'].includes(r.status)).length;
  openDialog('Delete my account', `<p>This erases your account for good: your name and email, your points, your activity and your payout requests. Points you already earned are anonymised and cannot be recovered.</p>
    ${waiting ? `<p class="hint">You have ${waiting} payout request${waiting===1?'':'s'} waiting. Those have to be settled with support before the account can be deleted.</p>` : ''}
    <label for="delete-confirm">Type DELETE to confirm</label>
    <div class="field"><input id="delete-confirm" type="text" maxlength="6" autocomplete="off" placeholder="DELETE"></div>
    <div class="form-status" role="status" id="delete-status"></div>
    <button class="btn primary wide" data-delete-now>Delete my account for good</button>
    <button class="btn secondary wide" data-close>Keep my account</button>`);
}
async function deleteNow(button){
  const status = document.getElementById('delete-status');
  const typed = (document.getElementById('delete-confirm')?.value || '').trim().toUpperCase();
  if (typed !== 'DELETE') { if (status) status.textContent = 'Type DELETE to confirm.'; return; }
  if (MOCK) { if (status) status.textContent = 'Demo mode: nothing was deleted.'; return; }
  button.disabled = true;
  if (status) status.textContent = 'Deleting…';
  try {
    const r = await privacyRpc('my_privacy_delete', {p_confirm:'DELETE'});
    if (!r.ok) { const e = await r.json().catch(()=>({})); throw Error(e.message || e.hint || 'Could not delete the account'); }
    try {
      const s = sessRead();
      if (s && s.user && s.user.id) localStorage.removeItem('qf:member:' + s.user.id);
      localStorage.removeItem(SESS_KEY);
      sessionStorage.clear();
    } catch (_) {}
    profile = user = activePage = null;
    openDialog('Account deleted', `<p>Your account and your personal details have been deleted. You will be taken back to the home page.</p>`);
    setTimeout(() => { location.replace('/'); }, 2500);
  } catch (e) {
    if (status) status.textContent = e.message || 'Could not delete the account. Contact support if it keeps failing.';
    button.disabled = false;
  }
}

// ------------------------------------------------------------------ SURVEYS
// Survey routers only: CPX Research and TheoremReach pay per completed survey. A partner
// appears only when it is live for the visitor's country, and the page says so plainly
// when none is.
const SURVEY_WALLS = ['cpx','theoremreach'];
function surveys(){
  const live = OFFERWALLS.filter(w => SURVEY_WALLS.includes(w.id) && wallVisible(w));
  const body = !visitorCountry
    ? countryPanel()
    : live.length
    ? `<div class="grid catalog-grid">${live.map(wallCard).join('')}</div>`
    : `<div class="empty panel">${icon('list')}<h3>No survey partner is live in your country yet</h3><p>Surveys come from our partners and each one decides which countries it serves. As soon as a survey partner is live for ${esc(visitorCountry)}, it appears here. The Offers tab lists every partner that is live for you now.</p><button class="btn secondary" data-go="offers">See all offers</button></div>`;
  return `<p class="hint" style="margin:2px 0 18px">Each survey sets its own length, eligibility and reward.</p>${body}
  <section class="panel"><h2>Getting paid for a survey</h2><ol class="ref-steps">
    <li>Open a survey partner and answer its screening questions honestly. The partner decides which surveys fit your profile and country.</li>
    <li>Finish the whole survey, including the last page. Closing it early pays nothing.</li>
    <li>The partner reports the completion to us and your points appear in your balance. Some partners report within minutes, others take up to a day.</li>
    <li>If a survey is missing, open a payout support message with the partner's name, the survey name and your tracking ID from Account.</li>
  </ol></section>`;
}

// ------------------------------------------------------------------ PROMOTIONS
// Everything on this page comes from the member's own row in the database through
// get_user_dashboard_extended: the check-in streak, the welcome reward, achievements and
// the levels. Nothing is estimated, and the page says so when nothing is running.
const PROMO = {loaded:false, busy:false, data:null, error:''};
async function loadPromos(){
  if (!user || PROMO.busy) return;
  PROMO.busy = true;
  try {
    if (MOCK) { PROMO.data = null; PROMO.error = ''; }
    else {
      const d = await rpcCall('get_user_dashboard_extended', {});
      PROMO.data = d && typeof d === 'object' ? d : null;
      PROMO.error = '';
    }
  } catch (e) { PROMO.error = e.message || 'Could not load the promotions.'; }
  PROMO.loaded = true;
  PROMO.busy = false;
  const host = document.getElementById('promo-body');
  if (host) host.innerHTML = promoBody();
}
function promotions(){ return `<div id="promo-body">${promoBody()}</div>`; }
function promoBody(){
  if (!PROMO.loaded) return `<p class="hint">Loading the promotions that are running for your account…</p>`;
  if (PROMO.error) return `<div class="empty panel">${icon('crown')}<h3>Promotions could not be loaded</h3><p>${esc(PROMO.error)}</p><p class="hint">Nothing is shown rather than a made-up number.</p></div>`;
  const d = PROMO.data;
  if (!d || !d.enabled) return `<div class="empty panel">${icon('crown')}<h3>No promotions are running right now</h3><p>When a bonus is live for your account it appears here with its real value. Nothing is shown until then.</p><button class="btn secondary" data-go="offers">Earn from offers</button></div>`;
  const checkin = d.checkin_today
    ? `<p class="empty-claim">Checked in today. Current streak: ${count(d.current_streak||0)} day${Number(d.current_streak)===1?'':'s'}.</p>`
    : `<p class="empty-claim">A check-in every day keeps the streak going and the bonus grows with it.</p><button class="btn secondary wide" data-claim-checkin>Check in today</button>`;
  const welcome = d.welcome_reward || {};
  const welcomeCard = welcome.reward
    ? `<p class="empty-claim">Your welcome bonus is credited: ${count(welcome.reward.points||0)} pts.</p>`
    : welcome.eligible
      ? `<p class="empty-claim">Your welcome bonus is waiting to be opened.</p><button class="btn secondary wide" data-claim-welcome>Open my welcome bonus</button>`
      : welcome.requires_verification
        ? `<p class="empty-claim">Confirm your email address to unlock the welcome bonus.</p>`
        : `<p class="empty-claim">No welcome bonus is available on this account right now.</p>`;
  const ach = Array.isArray(d.achievements) ? d.achievements : [];
  const achRows = ach.length ? ach.map(a => `<div class="ach${a.unlocked?' done':''}">${icon(a.unlocked?'checkCircle':'crown')}<div>${esc(a.title)}<small>${esc(a.description||'')}</small></div><strong>${count(a.reward_points||0)} pts</strong></div>`).join('')
    : '<p class="empty-claim">No achievements are set up yet.</p>';
  const pool = prizes.reduce((a,b)=>a+b,0);
  const level = d.current_level ? `<p class="empty-claim">Your level: <strong>${esc(d.current_level.name||'')}</strong>${d.next_level?` · next at ${count(d.next_level.min_points||0)} earned pts`:''}</p>` : '';
  return `<div class="promo-grid">
    <section class="panel promo-card"><h2>${icon('clock')}Daily check-in</h2>${checkin}</section>
    <section class="panel promo-card"><h2>${icon('gift')}Welcome bonus</h2>${welcomeCard}</section>
    <section class="panel promo-card"><h2>${icon('crown')}Levels</h2>${level || '<p class="empty-claim">Levels appear once you have earned from offers.</p>'}</section>
    <section class="panel promo-card"><h2>${icon('trophy')}Weekly leaderboard</h2><p class="empty-claim">${money(pool)} in prizes each week for the top ten earners, counted from recorded earnings only.</p><button class="btn secondary wide" data-go="leaders">See the board</button></section>
  </div>
  <section class="panel promo-card"><h2>${icon('checkCircle')}Achievements</h2>${achRows}</section>`;
}
async function claimCheckin(button){
  if (MOCK) return notify('Demo mode: nothing was claimed.');
  button.disabled = true;
  try {
    const r = await rpcCall('claim_daily_checkin', {});
    if (r && r.already_claimed) notify('Today is already checked in.');
    else notify(`Check-in recorded · +${count((r && r.points) || 0)} pts`);
    PROMO.loaded = false;
    await loadMember();
    loadPromos();
    loadLive();
  } catch (e) { notify(e.message || 'Could not record the check-in.'); button.disabled = false; }
}
async function claimWelcome(button){
  if (MOCK) return notify('Demo mode: nothing was claimed.');
  button.disabled = true;
  try {
    const rolled = await rpcCall('roll_welcome_reward', {});
    const r = await rpcCall('claim_welcome_reward', {});
    const pts = (r && (r.points || r.points_awarded)) || (rolled && (rolled.points || rolled.points_awarded)) || 0;
    notify(pts ? `Welcome bonus credited · +${count(pts)} pts` : 'Welcome bonus opened.');
    PROMO.loaded = false;
    await loadMember();
    loadPromos();
    loadLive();
  } catch (e) { notify(e.message || 'Could not open the welcome bonus.'); button.disabled = false; }
}

function account() {
  return `<div class="account-layout">
    <section class="panel settings"><div class="profile"><span class="avatar">${initials(displayName())}</span><div><h2>${esc(displayName())}</h2><small>${esc(user?.email||'')}</small></div></div>
      <form id="profile"><label for="name">Display name</label><div class="field"><input id="name" type="text" maxlength="20" required value="${esc(displayName())}"></div>
        <p class="hint">This is the name on your account. Public lists show an alias unless you turn that off below.</p>
        <button class="btn secondary wide">Save changes</button><p class="hint" id="profile-status" role="status"></p></form>
      <section class="panel"><h2>Sign-in details</h2>
        <div class="row">${icon('mail')}<div>${esc(user?.email||'')}<small>Email address</small></div><button class="text-link" data-change-email>Change</button></div>
        <div class="row">${icon('lock')}<div>Password<small>At least 8 characters</small></div><button class="text-link" data-change-password>Change</button></div>
        <p class="hint">An email change only applies once both the old and the new address confirm it.</p>
      </section>
      <section class="privacy panel"><h2>Privacy</h2>
        <p class="hint">Your own balance, history and cashouts stay visible to you whatever you choose here.</p>
        ${PRIVACY_ROWS.map(([key,label,note]) => `<label class="toggle"><input type="checkbox" data-privacy="${key}" ${PRIVACY[key]?'checked':''}><span>${label}</span></label><p class="hint">${note}</p>`).join('')}
        <p class="hint" id="privacy-status" role="status"></p>
      </section>
      <button class="ref-row" data-go="refer">${icon('gift')}<div>Refer &amp; earn<small>Get ${REFERRAL.pct}% of what each friend earns.</small></div>${icon('arrow')}</button>
      <a class="ref-row" href="/help/" target="_blank" rel="noopener">${icon('globe')}<div>Help centre<small>How offers, points, cashouts and account details work.</small></div>${icon('arrow')}</a>
      <a class="ref-row" href="https://www.trustpilot.com/review/quantumfinai.me" target="_blank" rel="noopener">${icon('crown')}<div>Rate us on Trustpilot<small>Leave a public review of QuantumFinAI. Honest reviews only.</small></div>${icon('arrow')}</a>
      <button class="text-link" data-logout>${icon('logout')} Log out</button>
      <section class="panel danger-zone"><h2>${icon('shield')}Delete my account</h2>
        <p class="hint">This erases your account for good: your name and email, your points, your activity and your payout requests. Anything you already earned is anonymised, not refunded, and cannot be recovered.</p>
        <button class="btn secondary wide" data-delete-account>Delete my account</button>
      </section></section>${records()}</div>`;
}
function showNotifications() {
  profile.read=true;
  save();
  updateShell();
  openDialog('Notifications', `<div class="row">${icon('trophy')}<div>Weekly prizes<small>View the top 50 earners this week.</small></div><button class="text-link" data-go="leaders">View</button></div>
    ${credited().length?`<div class="row">${icon('coin')}<div>Latest reward<small>${esc(credited()[0].title)} · +${count(credited()[0].points)} pts</small></div></div>`:''}
    ${profile.requests.length?`<div class="row">${icon('wallet')}<div>Demo cashout recorded<small>${esc(profile.requests[0].title)} · ${money(profile.requests[0].points)}</small></div></div>`:''}
    <button data-go="account" class="btn secondary wide">Account activity</button>`);
}
function updateShell() {
  $('.side-balance').innerHTML = `<small>Available balance</small>${points(balance())}<div class="between">${money(balance())}<button class="text-link" data-go="cashout">Cash out ${icon('arrow')}</button></div>`;
  $('.user-chip').innerHTML = `<span class="avatar">${initials(displayName())}</span><span>${esc(displayName())}</span>${icon('right')}`;
  $('.topbar .avatar').textContent = displayName().slice(0,2).toUpperCase();
  $('.bell').classList.toggle('unread',!profile.read);
}
function updateTabs() {
  $$('.tabs [role="tab"]').forEach(btn=>{
    const current = btn.dataset.go===activePage;
    btn.setAttribute('aria-selected',String(current));
    btn.tabIndex = current?0:-1;
  });
  view.setAttribute('aria-labelledby',(small.matches?'bottom-':'side-')+activePage);
}
function renderPage(page, reset=true, query='') {
  if (!user) return;
  activePage = page;
  const title = pageTitle(page);
  const markup = ({overview,offers:catalog,leaders,cashout,account,surveys,promotions,refer}[page]||overview)();
  view.innerHTML = `<h1>${page==='leaders'?'Weekly leaders':title}</h1>${markup}`;
  document.title = title+' · QuantumFinAI';
  updateTabs();
  if (page==='account') { loadPrivacy(); }
  if (page==='refer') { loadReferral(); }
  if (page==='promotions') { loadPromos(); }
  if (page==='offers') {
    if (typeof query === 'string') FILTERS.q = query;
    filterOffers(true);
    if (ADB.loaded) paintAdb(); else loadAdbOffers();
  }
  if (page==='overview') {
    if (ADB.loaded) paintAdb(); else loadAdbOffers();
    paintOverviewWalls();
  }
  if (page==='cashout') updateAmount();
  if (reset) window.scrollTo({top:0,behavior:'instant'});
}
function go(page,query='') {
  if (modal.open) modal.close();
  if (!user) return;
  if (location.hash!=='#'+page) history.pushState(null,'','#'+page);
  renderPage(page,true,query);
}
// Real member data: balance, recorded earnings and withdrawal requests come from the
// same tables the live site reads. Nothing is invented if a read fails; the page keeps
// the honest empty state.
async function loadMember(){
  try {
    const [prof, led, wds, methods] = await Promise.all([
      rpcCall('my_profile_summary').catch(()=>null),
      db('points_ledger?select=delta,reason,offer_name,created_at&order=created_at.desc&limit=60'),
      db('withdrawal_requests?select=id,method_code,points,fee_points,net_points,destination,status,created_at&order=created_at.desc&limit=50'),
      db('withdrawal_methods?select=code,label,min_points,fee_pct&active=eq.true&order=label')
    ]);
    // The payout list is the live active list, not a copy: same codes the request function expects.
    if (applyMethods(methods)) paintMethods();
    if (prof && prof.balance !== undefined && prof.balance !== null) LIVE_BALANCE = Math.max(0, Number(prof.balance));
    if (prof && prof.name) profile.name = prof.name;
    if (Array.isArray(led)) profile.history = led.filter(r=>Number(r.delta)>0).map(r=>({title:r.offer_name || String(r.reason||'Reward').replace(/_/g,' '), points:Number(r.delta), day:String(r.created_at).slice(0,10), status:'recorded'}));
    if (Array.isArray(wds)) profile.requests = wds.map(w=>({id:w.id, points:Number(w.points), fee:Number(w.fee_points||0), net:Number(w.net_points ?? w.points), method:w.method_code, destination:w.destination||'', title:methodName(w.method_code)+' cashout', day:String(w.created_at).slice(0,10), status:w.status}));
    save();
    updateShell();
    if (activePage) renderPage(activePage, false);
  } catch (e) { /* stay on the empty state rather than show a made-up number */ }
}

function stripHeaderSearch(){
  // Only the search field goes: its wrapper also holds the bell and the avatar.
  const f = document.getElementById('global-search');
  if (f) f.remove();
}
function enter(account, next, restored=false) {
  if (modal.open) modal.close();
  // getSession() hands back {user}, a direct call hands back the user itself. Accept both:
  // taking the wrapper as the user made every sign-in throw on user.email and dropped the
  // visitor back on the public page (the sign-up card) right after a successful login.
  user = account && account.user ? account.user : account;
  stripHeaderSearch();
  profile=read(profileKey(),null,true) || makeProfile();
  destination=null;
  $('#public').hidden=true;
  $('#app').hidden=false;
  $('.skip').href='#app-main';
  updateShell();
  const hash=location.hash.slice(1);
  const target=restored && isPage(hash)?hash:next?.page || 'overview';
  history.replaceState(null,'','#'+target);
  renderPage(target);
  $('#app-main').focus({preventScroll:true});
  if (next?.offer!=null) showOffer(next.offer);
  loadMember();
}
async function logOut() {
  $('[data-logout]').disabled=true;
  try { await auth.signOut(); notify('Logged out'); }
  catch { notify('Logged out locally. Remote sign-out could not be confirmed.'); }
  profile=user=activePage=null;
  $$('.auth').forEach(form=>{
    form.reset();
    $('.form-status',form).textContent='';
    const password = form.elements.password;
    if (password.type==='text') $('[data-eye]',form).click();
  });
  $('#app').hidden=true;
  $('#public').hidden=false;
  $('.skip').href='#main';
  $('#global-search').reset();
  view.innerHTML='';
  $$('.side-balance,.user-chip,.topbar .avatar').forEach(el=>el.replaceChildren());
  document.title='QuantumFinAI — Rewards for your time';
  history.replaceState(null,'','#home');
  window.scrollTo({top:0,behavior:'instant'});
  $('.brand').focus({preventScroll:true});
}

function ensurePublicOffers() {
  if (document.getElementById('public-offers')) return;
  const anchor = document.getElementById('how') || document.getElementById('featured');
  if (!anchor) return;
  const section = document.createElement('section');
  section.className = 'container section reveal';
  section.id = 'public-offers';
  section.setAttribute('aria-labelledby', 'public-offers-title');
  section.hidden = true;
  section.innerHTML = '<div class="section-head"><h2 id="public-offers-title">Live offers today</h2></div>'
    + '<p class="hint">Real offers from our partners. Every reward already includes your share.</p>'
    + '<div class="grid" id="public-adb"></div>';
  anchor.before(section);
}
function setupMarketing() {
  drawWaves();
  ensurePublicOffers();
  $('.drawer-nav').innerHTML=$('.public-nav').innerHTML;
  $('.footer-brand').prepend($('.brand').cloneNode(true));
  $('#signup-form').innerHTML=authForm('signup',true);
  tsRender('hero-ts');
  $('#year').textContent=new Date().getFullYear();
  const note=$('#demo-note'); if (note) note.textContent='';
  const values={methods:WITHDRAW_METHODS.length,min:money(minimum),minPts:count(minimum),share:shareLabel};
  $$('[data-value]').forEach(el=>el.textContent=values[el.dataset.value]);
  $('.donut').style.setProperty('--share',shareLabel);
  $('.stack').innerHTML=['btc','paypal','visa'].map(id=>`<div>${paymentMark(id)}</div>`).join('');
  // Recorded earnings only; the card hides itself while there are none.
  const board = (LIVE.leaders || []).slice(0,3);
  const mini = $('.mini-board');
  if (mini) {
    const card = mini.closest('article');
    if (card) card.hidden = !board.length;
    mini.innerHTML = board.map((r,i)=>`<div><b>#${i+1}</b> ${esc(r.alias)} <span>${count(r.points)} pts</span></div>`).join('');
  }
  $('.payments').innerHTML=WITHDRAW_METHODS.map(m=>`<li>${paymentMark(m.mark||m.id)}${m.label}</li>`).join('');
  const answers = [
    ['How do I earn points?', 'Choose an offer and read the task before you start. Play to the required level, try an app, or finish a survey. Your points arrive when the partner verifies the task.'],
    ['Does it cost anything to join?', 'Creating an account is free. Check the details of each offer for any purchase requirements before you begin.'],
    ['What are my points worth?', `Every ${count(POINTS_PER_USD)} points is worth ${money(POINTS_PER_USD)}. We show both amounts on each offer so you can compare them before starting.`],
    ['How much can I withdraw?', `Withdrawals start at ${money(minimum)}. Each payout method has its own minimum, and you can redeem up to your available balance.`],
    ['When will I receive my payout?', 'The estimate depends on the method. Choose a card in Cashout to see the processing time before you request a withdrawal. Demo requests do not send money.'],
    ['Why haven’t my points appeared?', 'Check that you used the right device and completed every step within the time limit. Some partners take longer to confirm a task. In demo mode, reopen the offer to simulate completion.'],
    ['How do weekly prizes work?', 'The top ten earners receive prizes each week. We count verified earnings from Monday at midnight UTC. Withdrawals do not reduce your rank.']
  ];
  $('.questions').innerHTML=answers.map(([q,a],i)=>`<div class="question panel">
    <h3><button id="q${i}" aria-expanded="${i===0}" aria-controls="a${i}" data-faq>${q}${icon('plus')}</button></h3>
    <div role="region" aria-labelledby="q${i}" id="a${i}" ${i?'hidden':''}><p>${a}</p></div></div>`).join('');
  const rail=$('#rail');
  paintRail();
  function railStatus() {
    if (!rail.clientWidth) return;
    $('[data-scroll="-1"]').disabled=rail.scrollLeft<2;
    $('[data-scroll="1"]').disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2;
    const i=Math.round(rail.scrollLeft/(rail.children[1].offsetLeft-rail.children[0].offsetLeft));
    $('#position').textContent='First visible offer '+(i+1)+' of '+rail.children.length;
  }
  function slide(dir) {
    rail.scrollBy({left:dir*(rail.children[1].offsetLeft-rail.children[0].offsetLeft),behavior:reduced.matches?'instant':'smooth'});
  }
  $$('[data-scroll]').forEach(btn=>btn.onclick=()=>slide(Number(btn.dataset.scroll)));
  rail.addEventListener('keydown',event=>{
    const key=event.key;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(key)) return;
    event.preventDefault();
    const prev=key==='ArrowLeft';
    const jump=key==='Home'?0:key==='End'?rail.children.length-1:null;
    const card=event.target.closest('.offer');
    if (card) {
      const index=jump??([...rail.children].indexOf(card)+(prev?-1:1));
      rail.children[index]?.querySelector('button').focus();
    } else slide(jump===null?(prev?-1:1):(jump?8:-8));
  });
  rail.addEventListener('scroll',railStatus,{passive:true});
  new ResizeObserver(railStatus).observe(rail);
  railStatus();
  const sticky=()=>$('#header').classList.toggle('solid',scrollY>12);
  sticky();
  window.addEventListener('scroll',sticky,{passive:true});
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries=>{
      for (const entry of entries) if (entry.isIntersecting) {
        $$('.public-nav a').forEach(a=>{
          if (a.hash==='#'+entry.target.id) a.setAttribute('aria-current','location');
          else a.removeAttribute('aria-current');
        });
      }
    },{rootMargin:'-15% 0px -54%'});
    $$('#main section').forEach(section=>spy.observe(section));
    if (!reduced.matches) {
      const observer=new IntersectionObserver(entries=>{
        entries.forEach(entry=>{
          if (entry.isIntersecting) {
            entry.target.classList.remove('waiting');
            observer.unobserve(entry.target);
          }
        });
      },{rootMargin:'80px'});
      $$('.reveal').forEach(section=>{section.classList.add('waiting');observer.observe(section);});
    }
  }
}
function setupWorkspace() {
  $$('.app-brand').forEach(el=>{
    const brand=$('.brand').cloneNode(true);
    brand.href='#overview';
    brand.setAttribute('aria-label','QuantumFinAI overview');
    el.append(brand);
  });
  $$('.tabs').forEach(nav=>{
    const prefix=nav.classList.contains('bottom')?'bottom-':'side-';
    nav.innerHTML=sections.map(([id,title,svg])=>`<button id="${prefix+id}" role="tab" aria-controls="view" data-go="${id}">${icon(svg)}${title}</button>`).join('');
    nav.addEventListener('keydown',e=>{
      const items=$$('button',nav);
      const i=items.indexOf(e.target);
      const keys={Home:0,End:items.length-1,ArrowLeft:i-1,ArrowUp:i-1,ArrowRight:i+1,ArrowDown:i+1};
      if (!Object.hasOwn(keys,e.key)) return;
      e.preventDefault();
      const next=items[(keys[e.key]+items.length)%items.length];
      go(next.dataset.go);
      next.focus();
    });
  });
  const side=$('.sidebar');
  if (side && !$('.side-more',side)) {
    const more=document.createElement('nav');
    more.className='side-more';
    more.setAttribute('aria-label','More pages');
    more.innerHTML=extraPages.map(([id,title,svg])=>`<button data-go="${id}">${icon(svg)}${title}</button>`).join('');
    $('.tabs',side).after(more);
  }
  small.addEventListener('change',()=>{
    if (!small.matches && drawer.open) drawer.close();
    if (user) updateTabs();
  });
  const modeBadge=$('.mode'); if (modeBadge) { if (MOCK) modeBadge.textContent='Demo'; else modeBadge.remove(); }
  paintLive();
  $('#pause').onclick=()=>{
    const paused=$('.ticker').classList.toggle('paused');
    $('#pause').innerHTML=icon(paused?'play':'pause');
    $('#pause').setAttribute('aria-pressed',String(paused));
    $('#pause').setAttribute('aria-label',paused?'Resume activity':'Pause activity');
  };
}

document.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target;
  if (form.matches('.auth')) submitAuth(form);
  if (form.id==='global-search') {
    go('offers',$('input',form).value);
    form.reset();
    $('.filters input').focus({preventScroll:true});
  }
  if (form.matches('.filters')) filterOffers(true);
  if (form.id==='withdraw') reviewRequest();
  if (form.id==='profile') saveName(form);
  if (form.id==='email-form') saveEmail(form.querySelector('button[type="submit"]'));
  if (form.id==='password-form') savePassword(form.querySelector('button[type="submit"]'));
});
document.addEventListener('input',e=>{
  if (e.target.closest('.filters')) filterOffers(true);
  if (e.target.matches('#amount,[name="method"]')) updateAmount();
});
document.addEventListener('keydown',e=>{
  if (user && !modal.open && e.key==='/' && !e.metaKey && !e.ctrlKey && !e.target.matches('input,select,textarea')) {
    e.preventDefault();
    $('#global-search input').focus();
  }
});
document.addEventListener('click',e=>{
  const target=e.target.closest('button,a');
  if (!target) return;
  const data=target.dataset;
  if (target.matches('.menu')) {
    drawer.showModal();
    target.setAttribute('aria-expanded','true');
  }
  if (target.matches('#drawer a')) drawer.close();
  if (target.matches('a[href="#leaders"]') && !user) {
    e.preventDefault();
    openDialog('Weekly leaders',leaders(),'large');
  }
  if (target.matches('.app-brand a')) { e.preventDefault(); go('overview'); }
  if ('close' in data) target.closest('dialog').close();
  if (target.matches('[data-privacy]')) savePrivacy(target.dataset.privacy, target.checked);
  if ('filters' in data) filterSheet();
  if (data.auth) showAuth(data.auth);
  if (data.info) information(data.info);
  if ('demo' in data) {
    const demo=saveSession(demoUser('alex@example.com'));
    enter(demo,destination);
  }
  if ('eye' in data) {
    const input=target.previousElementSibling;
    const show=input.type==='password';
    input.type=show?'text':'password';
    target.innerHTML=icon(show?'hide':'eye');
    target.setAttribute('aria-label',show?'Hide password':'Show password');
    target.setAttribute('aria-pressed',String(show));
  }
  if ('faq' in data) {
    const open=target.getAttribute('aria-expanded')!=='true';
    $$('[data-faq]').forEach(btn=>{
      const expanded=btn===target && open;
      btn.setAttribute('aria-expanded',String(expanded));
      document.getElementById(btn.getAttribute('aria-controls')).hidden=!expanded;
    });
  }
  if ('cancelReq' in data) cancelRequest(data.cancelReq);
  if ('changeReq' in data) changeRequest(data.changeReq);
  if ('cancelNow' in data) cancelNow(data.cancelNow, false);
  if ('changeNow' in data) cancelNow(data.changeNow, true);
  if ('copyRef' in data) copyRef();
  if ('shareRef' in data) shareRef();
  if ('all' in data) {
    openDialog('All offers',catalog(),'large');
    filterOffers(true);
  }
  if (data.go) {
    go(data.go);
    if (target.getAttribute('role') !== 'tab') view.focus({preventScroll:true});
  }
  if ('offer' in data) showOffer(Number(data.offer));
  if (target.dataset.wallpanel) openWallPanel(target.dataset.wallpanel);
  if ('joinOffer' in data || 'loginOffer' in data) showAuth('joinOffer' in data?'signup':'login',{page:'offers',offer:Number(data.joinOffer??data.loginOffer)});
  if ('start' in data && MOCK && user) {
    const id=Number(data.start);
    if (!profile.started.includes(id)) profile.started.push(id);
    save();
    if (activePage==='offers') filterOffers();
    else renderPage(activePage,false);
    showOffer(id);
  }
  if ('complete' in data) completeDemo(Number(data.complete));
  if (data.wall) openOfferWall(data.wall);
  if ('more' in data) {
    const previous=limit;
    limit+=8;
    filterOffers();
    $$('.catalog-grid .start')[previous]?.focus({preventScroll:true});
  }
  if ('reset' in data) {
    Object.assign(FILTERS, {q:'', network:'', category:'', device:'', sort:''});
    const f = $('.filters'); if (f) f.reset();
    filterOffers(true);
  }
  if ('max' in data) {
    $('#amount').value=(balance()/POINTS_PER_USD).toFixed(2);
    updateAmount();
  }
  if ('confirm' in data) confirmRequest(target);
  if ('notifications' in data) showNotifications();
  if ('logout' in data) logOut();
  if ('changeEmail' in data) changeEmailDialog();
  if ('changePassword' in data) changePasswordDialog();
  if ('deleteAccount' in data) deleteAccountDialog();
  if ('deleteNow' in data) deleteNow(target);
  if ('claimCheckin' in data) claimCheckin(target);
  if ('claimWelcome' in data) claimWelcome(target);
});
window.addEventListener('hashchange',()=>{
  const hash=location.hash.slice(1);
  if (modal.open) modal.close();
  if (user && hash!=='app-main') {
    const target=isPage(hash)?hash:'overview';
    if (target!==hash) history.replaceState(null,'','#'+target);
    renderPage(target);
  }
});

function applyCountry() {
  // Real data only: with no per-offer rows in the database the catalogue stays empty,
  // Quick start hides itself and the Offers tab shows the partner walls instead.
  offers = [];
}

async function init() {
  captureRef();
  refStyles();
  uiStyles();
  visitorCountry = await resolveCountry();
  applyCountry();
  if (visitorCountry) loadAdbOffers();
  loadLive();
  setInterval(loadLive, 60000);
  $$('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
  buildArt();
  setupMarketing();
  setupWorkspace();
  loadAdbOffers();
  const restored=await auth.getSession();
  if (restored) enter(restored,null,true);
  else if (location.hash==='#leaders') openDialog('Weekly leaders',leaders(),'large');
}
init();

/*
  Integration index
  INTEGRATION: SUPABASE AUTH — config and session adapter
  INTEGRATION: OFFERWALLS & POSTBACKS — partner definitions and openOfferWall(id)
  INTEGRATION: POINTS ECONOMY — rate, share and currency helpers
  INTEGRATION: WITHDRAWAL METHODS — method minimums and processing times
  INTEGRATION: RECORDED EARNINGS — buildLeaderboard(recordedEarnings)
  INTEGRATION: CASHOUT REQUESTS — review and local confirmation
  INTEGRATION: REFERRALS — get_my_referral_summary / apply_referral_code, 10% paid by the site
*/
