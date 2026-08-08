/* ============================================================
   App shell — navigation, routing and boot.
   ============================================================ */
var App = (function () {
  'use strict';

  var ROUTES = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊', view: function () { return Dashboard; }, mobile: 'Home' },
    { id: 'billing',   label: 'Billing',   icon: '🧾', view: function () { return Billing; },   mobile: 'Bill' },
    { id: 'inventory', label: 'Inventory', icon: '📦', view: function () { return Inventory; }, mobile: 'Stock' },
    { id: 'orders',    label: 'Orders',    icon: '📝', view: function () { return Orders; },    mobile: 'Orders' },
    { id: 'rates',     label: 'Daily Rates', icon: '📈', view: function () { return Rates; },   mobile: 'Rates' },
    { id: 'purchase',  label: 'Purchase / Stock In', icon: '🚚', view: function () { return Purchase; } },
    { id: 'reports',   label: 'Reports',   icon: '📑', view: function () { return Reports; } },
    { id: 'settings',  label: 'Settings',  icon: '⚙️', view: function () { return Settings; } }
  ];

  var current = 'dashboard';
  var viewEl, titleEl, actionsEl, sidebar;

  function route(id) {
    for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].id === id) return ROUTES[i];
    return ROUTES[0];
  }

  function go(id) {
    if (current !== id && current === 'billing') Billing.reset();
    current = id;
    if (location.hash !== '#' + id) location.hash = id;
    sidebar.classList.remove('open');
    render();
  }

  function actions(html) { actionsEl.innerHTML = html || ''; }

  function render() {
    var r = route(current);
    titleEl.textContent = r.label;
    actions('');
    viewEl.innerHTML = '';
    window.scrollTo(0, 0);
    try {
      r.view().render(viewEl);
    } catch (e) {
      console.error(e);
      viewEl.innerHTML = '<div class="card card-pad"><b>Something went wrong on this screen.</b>' +
        '<div class="hint" style="margin-top:6px">' + U.esc(e.message || e) + '</div></div>';
    }
    paintNav();
  }

  function paintNav() {
    U.$$('#navDesktop button, #navMobile button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.r === current);
    });
  }

  function buildNav() {
    var dn = document.getElementById('navDesktop');
    dn.innerHTML = ROUTES.map(function (r) {
      return '<button data-r="' + r.id + '"><span class="ico">' + r.icon + '</span>' + U.esc(r.label) + '</button>';
    }).join('');

    var mob = ROUTES.filter(function (r) { return r.mobile; });
    var mn = document.getElementById('navMobile');
    mn.style.gridTemplateColumns = 'repeat(' + mob.length + ',1fr)';
    mn.innerHTML = mob.map(function (r) {
      return '<button data-r="' + r.id + '"><span class="ico">' + r.icon + '</span>' + U.esc(r.mobile) + '</button>';
    }).join('');

    U.on(dn, 'click', 'button', function (e, t) { go(t.dataset.r); });
    U.on(mn, 'click', 'button', function (e, t) { go(t.dataset.r); });
  }

  /** shop name, logo and the headline rates in the sidebar */
  function refreshChrome() {
    var s = Store.S.settings;
    document.getElementById('brandName').textContent = s.shopName || 'Jewellers';
    document.getElementById('brandSub').textContent = s.tagline || 'Billing & Stock';
    var mark = document.getElementById('brandMark');
    mark.innerHTML = s.logo ? '<img src="' + s.logo + '" alt="">' : '💍';
    document.title = (s.shopName || 'Jewellery') + ' — Billing & Inventory';

    var h = Store.headline(U.today());
    var chip = function (el, r, label) {
      if (!r) { el.innerHTML = ''; return; }
      var d = r.diff;
      var arrow = d == null || d === 0 ? '' : (d > 0 ? ' <span class="up">▲</span>' : ' <span class="down">▼</span>');
      el.innerHTML = '<span>' + U.esc(label) + '</span><b>' + (r.rate ? '₹' + U.money(r.rate, 0) : '—') + arrow + '</b>';
    };
    chip(document.getElementById('sideRateGold'), h.gold, h.gold ? h.gold.cat.name : '');
    chip(document.getElementById('sideRateSilver'), h.silver, h.silver ? h.silver.cat.name : '');
  }

  /* ---------------- boot ---------------- */

  function boot() {
    viewEl = document.getElementById('view');
    titleEl = document.getElementById('pageTitle');
    actionsEl = document.getElementById('topbarActions');
    sidebar = document.querySelector('.sidebar');

    document.getElementById('mobMenu').onclick = function () { sidebar.classList.toggle('open'); };
    document.addEventListener('click', function (e) {
      if (window.innerWidth > 900) return;
      if (!sidebar.classList.contains('open')) return;
      if (sidebar.contains(e.target) || e.target.id === 'mobMenu') return;
      sidebar.classList.remove('open');
    });

    buildNav();

    Store.load().then(function () {
      refreshChrome();
      var h = (location.hash || '').replace('#', '');
      if (h && route(h).id === h) current = h;
      document.getElementById('boot').classList.add('hidden');
      document.getElementById('shell').classList.remove('hidden');
      render();

      if (DB.mode === 'ls') {
        setTimeout(function () {
          UI.toast('Running on simple storage — take backups often (Settings → Backup)', 'bad', 5000);
        }, 900);
      }
    }).catch(function (e) {
      console.error(e);
      document.getElementById('boot').innerHTML =
        '<div class="boot-inner"><div class="boot-logo">⚠️</div>' +
        '<div>Could not start: ' + U.esc(e.message || e) + '</div></div>';
    });

    window.addEventListener('hashchange', function () {
      var h = (location.hash || '').replace('#', '');
      if (h && h !== current && route(h).id === h) { current = h; render(); }
    });

    // keyboard shortcuts for the counter PC
    document.addEventListener('keydown', function (e) {
      if (UI.isOpen()) return;
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (e.key === 'F2') { e.preventDefault(); go('billing'); setTimeout(function () { Billing.newBill(); }, 30); }
      if (e.key === 'F3') { e.preventDefault(); go('inventory'); }
      if (e.key === 'F4') { e.preventDefault(); go('rates'); }
      if (e.key === 'F6') { e.preventDefault(); go('reports'); }
    });

    // install the offline cache when served over http(s); file:// has no service workers
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  return { go: go, render: render, actions: actions, refreshChrome: refreshChrome, ROUTES: ROUTES };
})();
