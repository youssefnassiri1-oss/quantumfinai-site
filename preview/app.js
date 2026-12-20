'use strict';

// INTEGRATION: SUPABASE AUTH
const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: ''
};
const MOCK = !CONFIG.SUPABASE_URL && !CONFIG.SUPABASE_ANON_KEY;

// INTEGRATION: POINTS ECONOMY
// Points are integers. Partner gross is converted to a member reward exactly once.
const POINTS_PER_USD = 1000;
const MEMBER_SHARE = 0.65;
const toPoints = usd => Math.round(usd * POINTS_PER_USD);
const memberPoints = grossUSD => Math.floor(toPoints(grossUSD) * MEMBER_SHARE);
const count = n => Number(n).toLocaleString('en-US');
const usdFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = pts => usdFormat.format(pts / POINTS_PER_USD);
const shareLabel = Math.round(MEMBER_SHARE * 100) + '%';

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
const OFFERWALLS = [
  {id:'nova', name:'NovaPlay', iframeUrl:'', postbackUrl:''},
  {id:'atlas', name:'Atlas', iframeUrl:'', postbackUrl:''},
  {id:'mint', name:'MintLabs', iframeUrl:'', postbackUrl:''},
  {id:'pulse', name:'Pulse', iframeUrl:'', postbackUrl:''}
];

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

// Inline illustration palettes belong only to the fictional products.
const offers = [
  ['Orbit Rush','nova','Games','Mobile',32,'Reach planet 8 within seven days.','rocket'],
  ['Castle Rise','atlas','Games','Mobile',48,'Upgrade your keep to level 12.','castle'],
  ['Gem Quest','mint','Games','All devices',18,'Clear the first 25 puzzles.','gem'],
  ['Drift City','nova','Games','Desktop',60,'Win five street races in career mode.','car'],
  ['Pocket Pals','pulse','Games','Mobile',15,'Adopt a pet and reach level 6.','fox'],
  ['Echo Music','atlas','Apps','Mobile',6,'Create your first playlist with ten songs.','sound'],
  ['Peak Steps','mint','Apps','Mobile',4,'Record three walks on separate days.','peak'],
  ['Color Study','pulse','Surveys','All devices',2,'Finish a six-minute design survey.','stack'],
  ['Solar Sprint','atlas','Games','Desktop',22,'Finish the first two missions.','rocket'],
  ['Trail Report','pulse','Surveys','All devices',3,'Answer questions about your last trip.','peak'],
  ['Crystal Match','nova','Games','Mobile',12,'Complete 20 rounds in classic mode.','gem'],
  ['Beat Review','mint','Surveys','Desktop',5,'Review five podcast samples.','sound'],
  ['Coastal Drive','atlas','Games','Mobile',42,'Unlock three cars in the garage.','car'],
  ['Flow Notes','mint','Apps','Desktop',8,'Create a project and organize three lists.','stack'],
  ['Pet Journal','pulse','Apps','Mobile',7,'Add a pet profile and set a reminder.','fox'],
  ['Royal Valley','nova','Games','All devices',80,'Reach town level 15 within 14 days.','castle']
].map(([name, network, category, device, gross, task, art], id) => ({
  id, name, network, category, device, points:memberPoints(gross), task, art,
  partner:OFFERWALLS.find(w => w.id === network).name
}));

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
const auth = {
  async signUp(email,password) {
    return saveSession(MOCK ? demoUser(email) : await authRequest('signup',{email,password}));
  },
  async signIn(email,password) {
    return saveSession(MOCK ? demoUser(email) : await authRequest('token?grant_type=password',{email,password}));
  },
  async signOut() {
    const current = read(sessionKey);
    write(sessionKey,null);
    if (!MOCK && current?.access_token) await authRequest('logout',{},current.access_token);
  },
  async getSession() {
    const current = read(sessionKey);
    if (!current?.user) return null;
    if (MOCK) return current.user;
    try { return await authRequest('user',undefined,current.access_token); }
    catch {
      try { return saveSession(await authRequest('token?grant_type=refresh_token',{refresh_token:current.refresh_token})); }
      catch { write(sessionKey,null); return null; }
    }
  }
};

const modal = $('#modal');
const drawer = $('#drawer');
const view = $('#view');
const sections = [['overview','Overview','grid'],['offers','Offers','tag'],['leaders','Leaders','trophy'],['cashout','Cashout','wallet'],['account','Account','person']];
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
  const name = user.email.split('@')[0].split(/[._+-]/)[0].slice(0,20);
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
const balance = () => total(credited()) - total(profile.requests);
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
  const mine = user ? credited().map(r=>({...r,member:user.id,name:displayName(),country:'—'})) : [];
  const board = buildLeaderboard([...sampleRecords(),...mine]);
  return `<div class="leaderboard">
    <div class="prizes panel"><div>${icon('trophy')}<strong>${money(prizes.reduce((a,b)=>a+b,0))} in weekly prizes</strong></div>
    <span>Top 10 members · Resets Monday at 00:00 UTC</span></div>
    <p class="rule">Rankings use recorded earnings only. Pending offers and clicks never count.</p>
    <div class="podium">${[1,0,2].map(i=>`<article class="panel place p${i+1}">
      <span class="rank">${i===0?icon('crown'):''} #${i+1}</span><span class="avatar">${initials(board[i].name)}</span>
      <strong>${esc(board[i].name)}</strong>${points(board[i].points)}<span>${money(prizes[i])} prize</span>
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
function openDialog(title, body, size='') {
  if (drawer.open) drawer.close();
  if (!modal.open) dialogReturn = document.activeElement;
  modal.className = size;
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = body;
  if (!modal.open) modal.showModal();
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
[drawer,modal].forEach(dialog=>{
  dialog.addEventListener('click',e=>{
    if (e.target!==dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) dialog.close();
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

// INTEGRATION: SUPABASE AUTH
const CONFIG = {
  // Public values from the live site (js/app.js). The anon/publishable key is safe to ship;
  // the service_role key must never appear in client code.
  SUPABASE_URL: 'https://rofcjlvxzctevqjzgvyt.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq'
};
// The preview stays in local demo mode; remove PREVIEW_DEMO once it replaces the live home page.
const PREVIEW_DEMO = location.pathname.startsWith('/preview') || ['localhost','127.0.0.1'].includes(location.hostname);
const MOCK = PREVIEW_DEMO || !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;

// INTEGRATION: POINTS ECONOMY
// Points are integers. Partner gross is converted to a member reward exactly once.
const POINTS_PER_USD = 1000;
const MEMBER_SHARE = 0.65;
const toPoints = usd => Math.round(usd * POINTS_PER_USD);
const memberPoints = grossUSD => Math.floor(toPoints(grossUSD) * MEMBER_SHARE);
const count = n => Number(n).toLocaleString('en-US');
const usdFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = pts => usdFormat.format(pts / POINTS_PER_USD);
const shareLabel = Math.round(MEMBER_SHARE * 100) + '%';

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
  {id:'wannads',    name:'Wannads',      status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia,...GROUPS.latam]},
  {id:'theoremreach',name:'TheoremReach',status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.asia,...GROUPS.latam]},
  {id:'mooffers',   name:'Mooffers',     status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia,...GROUPS.latam]},
  {id:'offery',     name:'Offery',       status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia,...GROUPS.latam]},
  {id:'gemiad',     name:'GemiAd',       status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia]},
  {id:'sharklio',   name:'Sharklio',     status:'active',  countries:[...GROUPS.anglophone,...GROUPS.europe,...GROUPS.mena,...GROUPS.asia,...GROUPS.latam]},
  {id:'pixylabs',   name:'PixyLabs',     status:'active',  countries:[...GROUPS.mena,...GROUPS.europe]},
  {id:'tapresearch',name:'TapResearch',  status:'pending', countries:[...ALL]},
  {id:'tapjoy',     name:'Tapjoy',       status:'pending', countries:[...ALL]},
  {id:'pubscale',   name:'PubScale',     status:'pending', countries:[...ALL]},
  {id:'besitos',    name:'Besitos',      status:'pending', countries:[...ALL]},
  {id:'adworkmedia',name:'AdWork Media', status:'pending', countries:[...ALL]},
  {id:'edgecash',   name:'EdgeCash',     status:'pending', countries:[...ALL]},
  {id:'hangmyads',  name:'HangMyAds',    status:'pending', countries:[...ALL]},
  {id:'fundolab',   name:'Fundo Lab',    status:'pending', countries:[...ALL]}
].map(w => ({...w, monogram: mark(w.name), iframeUrl:'', postbackUrl:''}));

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

// Inline illustration palettes belong only to the fictional products.
const ALL_OFFERS = [
  ['Orbit Rush','cpx','Games','Mobile',32,'Reach planet 8 within seven days.','rocket'],
  ['Castle Rise','mobivortex','Games','Mobile',48,'Upgrade your keep to level 12.','castle'],
  ['Gem Quest','wannads','Games','All devices',18,'Clear the first 25 puzzles.','gem'],
  ['Drift City','cpx','Games','Desktop',60,'Win five street races in career mode.','car'],
  ['Pocket Pals','theoremreach','Games','Mobile',15,'Adopt a pet and reach level 6.','fox'],
  ['Echo Music','mobivortex','Apps','Mobile',6,'Create your first playlist with ten songs.','sound'],
  ['Peak Steps','wannads','Apps','Mobile',4,'Record three walks on separate days.','peak'],
  ['Color Study','theoremreach','Surveys','All devices',2,'Finish a six-minute design survey.','stack'],
  ['Solar Sprint','mobivortex','Games','Desktop',22,'Finish the first two missions.','rocket'],
  ['Trail Report','theoremreach','Surveys','All devices',3,'Answer questions about your last trip.','peak'],
  ['Crystal Match','cpx','Games','Mobile',12,'Complete 20 rounds in classic mode.','gem'],
  ['Beat Review','wannads','Surveys','Desktop',5,'Review five podcast samples.','sound'],
  ['Coastal Drive','mobivortex','Games','Mobile',42,'Unlock three cars in the garage.','car'],
  ['Flow Notes','wannads','Apps','Desktop',8,'Create a project and organize three lists.','stack'],
  ['Pet Journal','theoremreach','Apps','Mobile',7,'Add a pet profile and set a reminder.','fox'],
  ['Royal Valley','cpx','Games','All devices',80,'Reach town level 15 within 14 days.','castle']
].map(([name, network, category, device, gross, task, art], id) => ({
  id, name, network, category, device, points:memberPoints(gross), task, art,
  partner:(OFFERWALLS.find(w => w.id === network) || {}).name || 'Partner',
  countries:name === 'Solar Sprint' ? ['US'] : null
}));
// Live list, rebuilt once the visitor's country is known.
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
const auth = {
  async signUp(email,password) {
    return saveSession(MOCK ? demoUser(email) : await authRequest('signup',{email,password}));
  },
  async signIn(email,password) {
    return saveSession(MOCK ? demoUser(email) : await authRequest('token?grant_type=password',{email,password}));
  },
  async signOut() {
    const current = read(sessionKey);
    write(sessionKey,null);
    if (!MOCK && current?.access_token) await authRequest('logout',{},current.access_token);
  },
  async getSession() {
    const current = read(sessionKey);
    if (!current?.user) return null;
    if (MOCK) return current.user;
    try { return await authRequest('user',undefined,current.access_token); }
    catch {
      try { return saveSession(await authRequest('token?grant_type=refresh_token',{refresh_token:current.refresh_token})); }
      catch { write(sessionKey,null); return null; }
    }
  }
};

const modal = $('#modal');
const drawer = $('#drawer');
const view = $('#view');
const sections = [['overview','Overview','grid'],['offers','Offers','tag'],['leaders','Leaders','trophy'],['cashout','Cashout','wallet'],['account','Account','person']];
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
  const name = user.email.split('@')[0].split(/[._+-]/)[0].slice(0,20);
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
const balance = () => total(credited()) - total(profile.requests);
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
  const mine = user ? credited().map(r=>({...r,member:user.id,name:displayName(),country:'—'})) : [];
  const board = buildLeaderboard([...sampleRecords(),...mine]);
  return `<div class="leaderboard">
    <div class="prizes panel"><div>${icon('trophy')}<strong>${money(prizes.reduce((a,b)=>a+b,0))} in weekly prizes</strong></div>
    <span>Top 10 members · Resets Monday at 00:00 UTC</span></div>
    <p class="rule">Rankings use recorded earnings only. Pending offers and clicks never count.</p>
    <div class="podium">${[1,0,2].map(i=>`<article class="panel place p${i+1}">
      <span class="rank">${i===0?icon('crown'):''} #${i+1}</span><span class="avatar">${initials(board[i].name)}</span>
      <strong>${esc(board[i].name)}</strong>${points(board[i].points)}<span>${money(prizes[i])} prize</span>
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
function openDialog(title, body, size='') {
  if (drawer.open) drawer.close();
  if (!modal.open) dialogReturn = document.activeElement;
  modal.className = size;
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = body;
  if (!modal.open) modal.showModal();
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
[drawer,modal].forEach(dialog=>{
  dialog.addEventListener('click',e=>{
    if (e.target!==dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) dialog.close();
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
    <label for="${prefix}-email">Email address</label>
    <div class="field">${icon('mail')}<input id="${prefix}-email" type="email" autocomplete="email" name="email" maxlength="254" required placeholder="you@example.com" ${inline?'':'autofocus'}></div>
    <label for="${prefix}-password">Password</label>
    <div class="field">${icon('lock')}<input id="${prefix}-password" name="password" type="password" autocomplete="${signup?'new':'current'}-password" minlength="${signup?8:1}" required placeholder="${passwordHint}">
    <button type="button" class="eye" aria-label="Show password" aria-pressed="false" data-eye>${icon('eye')}</button></div>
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
}
async function submitAuth(form) {
  const submit = $('button[type="submit"]',form);
  const status = $('.form-status',form);
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  const intent = destination;
  submit.disabled = true;
  status.textContent = 'Please wait…';
  try {
    const account = await auth[form.dataset.mode==='signup'?'signUp':'signIn'](email,password);
    form.reset();
    status.textContent = account ? '' : 'Check your inbox to confirm your email, then log in.';
    if (account) enter(account,intent);
  } catch (error) { status.textContent = error.message || 'Could not connect. Try again.'; }
  finally { submit.disabled = false; }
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
  return `<label class="select"><span class="sr">${label}</span><select name="${id}" aria-label="${label}">${opts.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select>${icon('down')}</label>`;
}
function countryPanel() {
  return `<div class="empty panel">${icon('globe')}<h3>We couldn't confirm your country</h3><p>Offers are matched to the country you browse from. Allow the check to run, or reload the page, and they will appear.</p></div>`;
}
function catalog() {
  const choices = arr => arr.map(v=>[v,v]);
  return `<form class="filters" role="search" aria-label="Filter offers">
    <label class="field">${icon('search')}<input name="q" type="search" placeholder="Search offers…" aria-label="Search catalog" maxlength="80"></label>
    ${picker('network','Network',[['','All networks'],...OFFERWALLS.map(w=>[w.id,w.name])])}
    ${picker('category','Category',[['','All categories'],...choices(['Games','Apps','Surveys'])])}
    ${picker('device','Device',[['','All devices'],...choices(['Desktop','Mobile'])])}
    ${picker('sort','Sort offers',[['','Featured'],['high','Reward ↓'],['low','Reward ↑']])}
  </form>
  <div class="between result-count"><span role="status"></span><button class="text-link" data-reset>Reset filters</button></div>
  <div class="grid catalog-grid"></div><div class="center more"></div>
  <div class="walls"><h2>Offer walls</h2>${visitorCountry ? `<div class="wall-grid">${OFFERWALLS.filter(wallVisible).map((w,i)=>`<button class="panel wall" data-wall="${w.id}"><span class="wallmark" aria-hidden="true">${w.monogram}</span><span>${w.name}<small>${offers.filter(o=>o.network===w.id).length} offers</small></span>${icon('upRight')}</button>`).join('')}</div>` : countryPanel()}
  ${pendingWalls().length ? `<h3 class="soon-title">Coming soon</h3><div class="wall-grid">${pendingWalls().map(w=>`<div class="panel wall soon"><span class="wallmark" aria-hidden="true">${w.monogram}</span><span>${w.name}<small>Coming soon</small></span></div>`).join('')}</div>` : ''}</div>`;
}
let limit = 8;
function filterOffers(reset=false) {
  const form = $('.filters');
  if (!form) return;
  if (reset) limit = 8;
  const {q,network,category,device,sort} = Object.fromEntries(new FormData(form));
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
  return `<section class="panel history"><h2>Recent activity</h2>${rows.slice(0,10).map(r=>`<div class="row">${icon(r.debit?'wallet':'checkCircle')}<div>${esc(r.title)}<small>${esc(r.day)} · ${r.debit?'Demo request':'Recorded'}</small></div><strong>${r.debit?'−':'+'}${count(r.points)} pts</strong></div>`).join('')||'<p>No activity recorded yet.</p>'}</section>`;
}
function overview() {
  const days = streak();
  const earned = total(credited().filter(r=>r.day===today()));
  const quick = offers.filter(o=>!done(o)).sort((a,b)=>Number(profile.started.includes(b.id))-Number(profile.started.includes(a.id))).slice(0,4);
  return `<div class="stats">
    <div class="panel total"><h3>${icon('wallet')}Available balance</h3>${points(balance())}<div class="between">${money(balance())}<button class="text-link" data-go="cashout">Cash out ${icon('arrow')}</button></div></div>
    <div class="panel"><h3>${icon('bolt')}Earned today</h3>${points(earned)}<div>${money(earned)}</div></div>
    <div class="panel"><h3>${icon('flame')}Earning streak</h3><strong>${days} day${days===1?'':'s'}</strong><div class="streak">${repeat(7,i=>`<span class="${i<days?'on':''}"></span>`)}</div></div>
  </div>
  <div class="section-head"><h2>Quick start</h2><button class="text-link" data-go="offers">All offers ${icon('arrow')}</button></div>
  <div class="grid">${quick.map(o=>offerCard(o)).join('')||'<p>You’ve completed all current offers.</p>'}</div>${records()}`;
}

// INTEGRATION: CASHOUT REQUESTS
// A real request needs a server-side balance check, a verified destination,
// and an idempotent debit. Demo requests never leave this browser.
function cashout() {
  return `<div class="cash-layout"><fieldset><legend>Choose a withdrawal method</legend>
    <div class="methods">${WITHDRAW_METHODS.map((m,i)=>`<label class="panel method">
      <input type="radio" name="method" value="${m.id}" ${!i?'checked':''}>
      ${paymentMark(m.id)}<strong>${m.label}</strong><small>Min. ${money(m.minPoints)}</small><small>${m.processing}</small></label>`).join('')}</div>
    </fieldset>
    <form id="withdraw" class="panel"><h2>Withdrawal</h2>
      <div class="between">Available ${points(balance())}</div>
      <label for="amount">Amount in USD</label><div class="field"><span>$</span><input type="number" inputmode="decimal" id="amount" step="0.01" required placeholder="0.00" aria-describedby="threshold converted">
      <button class="text-link" type="button" data-max>Max</button></div>
      <div id="converted" aria-live="polite"></div>
      <p id="threshold"></p><p>${money(POINTS_PER_USD)} = ${count(POINTS_PER_USD)} points</p>
      <button class="btn primary wide" type="submit">Request cashout ${icon('arrow')}</button>
      <p class="hint">${MOCK?'Demo only. No money will be sent.':'Live withdrawals require a connected payout service.'}</p>
    </form></div>${records()}`;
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
  $('#withdraw [type="submit"]').disabled = !MOCK || !pts || !!error || !input.validity.valid;
}
function reviewRequest() {
  const {m,pts} = payoutData();
  if (!MOCK || !Number.isSafeInteger(pts) || pts<m.minPoints || pts>balance()) return;
  openDialog('Review demo cashout',`<p>Request ${money(pts)} via ${m.label} for ${count(pts)} points? Your new demo balance will be ${count(balance()-pts)} points.</p><p>No funds will be transferred.</p>
    <button class="btn primary wide" data-confirm="${pts}" data-method="${m.id}">Confirm demo request</button><button data-close class="btn secondary wide">Cancel</button>`);
}
function confirmRequest(button) {
  const {m,pts} = payoutData();
  if (!MOCK || button.disabled || m.id!==button.dataset.method || pts!==Number(button.dataset.confirm) || pts<m.minPoints || pts>balance()) return;
  button.disabled=true;
  profile.requests.unshift({points:pts,title:m.label+' cashout',day:today()});
  profile.read=false;
  save();
  modal.close();
  updateShell();
  renderPage('cashout', false);
  notify(`Demo request recorded · ${money(pts)} via ${m.label}`);
}
function account() {
  return `<div class="account-layout">
    <section class="panel settings"><div class="profile"><span class="avatar">${initials(displayName())}</span><div><h2>${esc(displayName())}</h2><small>${esc(user.email)}</small></div></div>
      <form id="profile"><label for="name">Display name</label><div class="field"><input id="name" type="text" maxlength="20" required value="${esc(displayName())}"></div>
        <p class="hint">Saved on this device.</p><button class="btn secondary wide">Save changes</button></form>
      <button class="text-link" data-logout>${icon('logout')} Log out</button></section>${records()}</div>`;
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
  const title = sections.find(s=>s[0]===page)[1];
  const markup = {overview,offers:catalog,leaders,cashout,account}[page]();
  view.innerHTML = `<h1>${page==='leaders'?'Weekly leaders':title}</h1>${markup}`;
  document.title = title+' · QuantumFinAI';
  updateTabs();
  if (page==='offers') {
    $('.filters [name="q"]').value = query;
    filterOffers(true);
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
function enter(account, next, restored=false) {
  if (modal.open) modal.close();
  user=account;
  profile=read(profileKey(),null,true) || makeProfile();
  destination=null;
  $('#public').hidden=true;
  $('#app').hidden=false;
  $('.skip').href='#app-main';
  updateShell();
  const hash=location.hash.slice(1);
  const target=restored && sections.some(([id])=>id===hash)?hash:next?.page || 'overview';
  history.replaceState(null,'','#'+target);
  renderPage(target);
  $('#app-main').focus({preventScroll:true});
  if (next?.offer!=null) showOffer(next.offer);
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

function setupMarketing() {
  drawWaves();
  $('.drawer-nav').innerHTML=$('.public-nav').innerHTML;
  $('.footer-brand').prepend($('.brand').cloneNode(true));
  $('#signup-form').innerHTML=authForm('signup',true);
  $('#year').textContent=new Date().getFullYear();
  if (!MOCK) $('#demo-note').textContent='Sample offers and earnings';
  const values={methods:WITHDRAW_METHODS.length,min:money(minimum),minPts:count(minimum),share:shareLabel};
  $$('[data-value]').forEach(el=>el.textContent=values[el.dataset.value]);
  $('.donut').style.setProperty('--share',shareLabel);
  $('.stack').innerHTML=['btc','paypal','visa'].map(id=>`<div>${paymentMark(id)}</div>`).join('');
  $('.mini-board').innerHTML=buildLeaderboard(sampleRecords()).slice(0,3).map((r,i)=>`<div><b>#${i+1}</b> ${r.name} <span>${count(r.points)} pts</span></div>`).join('');
  $('.payments').innerHTML=WITHDRAW_METHODS.map(m=>`<li>${paymentMark(m.id)}${m.label}</li>`).join('');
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
  rail.innerHTML=offers.slice(0,8).map(o=>offerCard(o,true)).join('');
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
  small.addEventListener('change',()=>{
    if (!small.matches && drawer.open) drawer.close();
    if (user) updateTabs();
  });
  $('.mode').textContent=MOCK?'Demo':'Sample data';
  const tape=offers.slice(0,8).map((o,i)=>`<span>${icon('coin')}<b>${demoNames[i+8]}</b> earned <strong>+${count(o.points)} pts</strong> in ${o.name}</span>`).join('');
  $('.track').innerHTML=`<div>${tape}</div><div aria-hidden="true">${tape}</div>`;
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
  if (form.id==='profile') {
    const name=$('#name').value.trim();
    if (!name) { $('#name').focus(); return notify('Enter a display name'); }
    profile.name=name;
    save();
    updateShell();
    renderPage('account',false);
    notify('Profile saved');
  }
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
  if ('all' in data) {
    openDialog('All offers',catalog(),'large');
    filterOffers(true);
  }
  if (data.go) {
    go(data.go);
    if (target.getAttribute('role') !== 'tab') view.focus({preventScroll:true});
  }
  if ('offer' in data) showOffer(Number(data.offer));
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
    $('.filters').reset();
    filterOffers(true);
    $('.filters input').focus();
  }
  if ('max' in data) {
    $('#amount').value=(balance()/POINTS_PER_USD).toFixed(2);
    updateAmount();
  }
  if ('confirm' in data) confirmRequest(target);
  if ('notifications' in data) showNotifications();
  if ('logout' in data) logOut();
});
window.addEventListener('hashchange',()=>{
  const hash=location.hash.slice(1);
  if (modal.open) modal.close();
  if (user && hash!=='app-main') {
    const target=sections.some(([id])=>id===hash)?hash:'overview';
    if (target!==hash) history.replaceState(null,'','#'+target);
    renderPage(target);
  }
});

function applyCountry() {
  offers = ALL_OFFERS.filter(o => {
    const wall = OFFERWALLS.find(w => w.id === o.network);
    if (!wall || !wallVisible(wall)) return false;
    const list = o.countries || wall.countries;
    return !!visitorCountry && list.includes(visitorCountry);
  });
}

async function init() {
  visitorCountry = await resolveCountry();
  applyCountry();
  $$('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
  buildArt();
  setupMarketing();
  setupWorkspace();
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
*/
