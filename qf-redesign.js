/* =====================================================================
   qf-redesign.js  |  load AFTER app.js and enhancements.js (classic <script>)
   1) switches the site between a PHONE layout and a COMPUTER layout
   2) replaces drawWallPartners() so partner networks are grouped by type
      instead of one scattered grid
   If app.js is loaded as type="module", paste drawWallPartners below into
   app.js (replace the old one, lines 244-294) instead of overriding it.
   ===================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('qf-fresh');

  /* ---------- 1. phone vs computer ---------- */
  var PHONE_MAX = 899; // px. Phones (also in landscape) and small tablets get the phone layout.
  var mq = window.matchMedia('(max-width: ' + PHONE_MAX + 'px)');
  function setDevice() { root.setAttribute('data-device', mq.matches ? 'mobile' : 'desktop'); }
  setDevice();
  if (mq.addEventListener) mq.addEventListener('change', setDevice); else mq.addListener(setDevice);

  var meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
  meta.content = '#F3F7FC';

  /* ---------- 2. partner networks, grouped ---------- */
  // data-open-xxx attributes are exactly the ones app.js listens for.
  var OPEN = {
    'CPX Research': 'cpx', 'Wannads': 'wannads', 'PubScale': 'pubscale', 'MobiVortex': 'mobivortex',
    'ayeT-Studios': 'ayet', 'Offery': 'offery', 'GemiAd': 'gemiad', 'PixyLabs': 'pixylabs',
    'Mooffers': 'mooffers', 'TheoremReach': 'theoremreach', 'Tapjoy': 'tapjoy', 'Sharklio': 'sharklio',
    'Moonetix': 'moonetix'
  };
  var GROUPS = [
    { id: 'surveys', title: 'Surveys',               hint: 'Answer questionnaires. Short, steady rewards.' },
    { id: 'games',   title: 'Games & apps',          hint: 'Try apps and play games to unlock rewards.' },
    { id: 'mixed',   title: 'All-in-one offerwalls', hint: 'Surveys, apps, trials and tasks in one wall.' }
  ];
  // Fallback when the partners table has no usable network_type. Edit freely.
  var BY_NAME = { 'CPX Research': 'surveys', 'TheoremReach': 'surveys', 'Tapjoy': 'games' };
  var DEFAULT_DESC = 'Complete surveys and tasks to earn points automatically.';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isLive(n) { return n.name === 'CPX Research' || n.status === 'partner'; }
  function byName(a, b) {
    if (a.name === 'CPX Research') return -1;
    if (b.name === 'CPX Research') return 1;
    return a.name.localeCompare(b.name);
  }
  function groupOf(n) {
    var t = String(n.network_type || '').toLowerCase();       // data first: partners.network_type
    if (/survey|research|panel/.test(t)) return 'surveys';
    if (/game|app|install/.test(t)) return 'games';
    return BY_NAME[n.name] || 'mixed';
  }

  var activeCat = 'all';

  function logoHtml(n) {
    var src = window.NET_LOGOS && window.NET_LOGOS[n.name];
    var wide = !!(window.NET_LOGOS_WIDE && window.NET_LOGOS_WIDE[n.name]);
    var inner = src
      ? '<img src="' + src + '" alt="' + esc(n.name) + ' logo" width="' + (wide ? 88 : 40) + '" height="40" ' +
        'style="width:' + (wide ? 88 : 40) + 'px;height:40px;object-fit:contain;border-radius:10px;background:' +
        (wide ? '#0a0f1e' : '#fff') + '">'
      : esc(n.name.slice(0, 2).toUpperCase());
    return '<div class="wall-logo' + (wide ? ' wall-logo-wide' : '') + '">' + inner + '</div>';
  }

  function cardHtml(n) {
    var live = isLive(n), key = OPEN[n.name];
    var btn = (live && key)
      ? '<button class="btn small" type="button" data-open-' + key + '="1">Open</button>'
      : '<button class="btn small ghost" type="button" disabled>Coming soon</button>';
    return '<article class="wall-card' + (live ? ' live' : '') + '">' +
      '<div class="wall-head">' + logoHtml(n) +
        '<div><h3 style="margin:0;font-size:16px">' + esc(n.name) + '</h3>' +
        '<span class="tag">' + (live ? 'Live now' : 'Integrating soon') + '</span></div></div>' +
      '<p class="note">' + esc(n.description || DEFAULT_DESC) + '</p>' + btn + '</article>';
  }

  function chip(id, label, count) {
    return '<button type="button" class="pill' + (activeCat === id ? ' on' : '') + '" data-wall="' + id + '">' +
      esc(label) + ' (' + count + ')</button>';
  }

  function drawWallPartners(nets) {
    var el = document.getElementById('wallgrid');
    if (!el) return;
    nets = nets || [];
    var live = nets.filter(isLive).sort(byName);
    var soon = nets.filter(function (n) { return !isLive(n); }).sort(byName);
    var by = { surveys: [], games: [], mixed: [] };
    live.forEach(function (n) { by[groupOf(n)].push(n); });
    var groups = GROUPS.filter(function (g) { return by[g.id].length; });
    if (activeCat !== 'all' && !by[activeCat]) activeCat = 'all';

    if (!live.length && !soon.length) { el.innerHTML = '<p class="note">No offerwalls available right now.</p>'; return; }

    var chips = '<div class="wall-filter" role="group" aria-label="Filter offerwalls">' +
      chip('all', 'All', live.length) +
      groups.map(function (g) { return chip(g.id, g.title, by[g.id].length); }).join('') + '</div>';

    var body = groups.map(function (g) {
      var hide = activeCat !== 'all' && activeCat !== g.id;
      return '<section class="wall-group" data-group="' + g.id + '"' + (hide ? ' hidden' : '') + '>' +
        '<h3 class="wall-sect">' + g.title + ' <span class="wall-count">' + by[g.id].length + '</span></h3>' +
        '<p class="wall-hint">' + g.hint + '</p>' +
        '<div class="wall-cards">' + by[g.id].map(cardHtml).join('') + '</div></section>';
    }).join('');

    var later = soon.length
      ? '<details class="wall-soon"><summary>Coming soon (' + soon.length + ')</summary>' +
        '<div class="wall-cards">' + soon.map(cardHtml).join('') + '</div></details>'
      : '';
    el.innerHTML = chips + body + later;
  }

  // One delegated listener: filter chips only show/hide groups (no re-fetch).
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#wallgrid [data-wall]');
    if (!b) return;
    activeCat = b.getAttribute('data-wall');
    document.querySelectorAll('#wallgrid [data-wall]').forEach(function (x) {
      x.classList.toggle('on', x === b);
    });
    document.querySelectorAll('#wallgrid .wall-group').forEach(function (g) {
      g.hidden = activeCat !== 'all' && g.getAttribute('data-group') !== activeCat;
    });
  });

  /* ---------- 3. Moonetix offerwall (wall.moonetix.com, signed link built server-side) ---------- */
  var SB_URL = 'https://rofcjlvxzctevqjzgvyt.supabase.co';
  var SB_KEY = 'sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq';
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-open-moonetix]');
    if (!b || b.disabled) return;
    b.disabled = true; b.classList.add('busy');
    (async function () {
      try {
        if (window.permitPartner && !(await window.permitPartner('Moonetix'))) return;
        var t = window.tok ? await window.tok() : null;
        if (!t) throw new Error('Please sign in again.');
        var r = await fetch(SB_URL + '/functions/v1/moonetix-wall', {
          method: 'POST',
          headers: { apikey: SB_KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
          body: '{}'
        });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok || !d.url) throw new Error(d.error || 'Offerwall is not available right now.');
        var viewer = document.getElementById('wall-viewer');
        var wrap = document.getElementById('svwrap');
        var title = document.getElementById('wall-title');
        if (title) title.textContent = 'Moonetix Offerwall';
        if (viewer) viewer.hidden = false;
        wrap.innerHTML = '<p class="note" style="padding:24px;text-align:center">Loading Moonetix Offerwall...</p>';
        if (viewer) viewer.scrollIntoView({ behavior: 'smooth' });
        var bar = document.createElement('p');
        bar.className = 'note';
        bar.style.cssText = 'padding:10px 16px;margin:0;text-align:center';
        bar.innerHTML = 'On iPhone? <a href="' + d.url + '" target="_blank" rel="noopener" style="color:#7dd3fc;text-decoration:underline">Open the offerwall in a new tab</a> so offers open correctly.';
        var f = document.createElement('iframe');
        f.src = d.url;
        f.title = 'Moonetix Offerwall';
        f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
        f.referrerPolicy = 'no-referrer';
        f.loading = 'lazy';
        f.style.cssText = 'width:100%;height:calc(100dvh - 130px);min-height:560px;border:0;background:#fff;display:block';
        wrap.replaceChildren(bar, f);
      } catch (err) {
        if (window.toast) toast(err.message); else alert(err.message);
      } finally {
        b.disabled = false; b.classList.remove('busy');
      }
    })();
  });

  window.drawWallPartners = drawWallPartners;          // app.js calls this by name
  if (window.NETS) drawWallPartners(window.NETS);      // already loaded? redraw now
})();
