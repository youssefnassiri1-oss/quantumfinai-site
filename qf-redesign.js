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
  if (window.NET_LOGOS && !window.NET_LOGOS['Moonetix']) {
    window.NET_LOGOS['Moonetix'] = 'data:image/png;base64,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';
  }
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
