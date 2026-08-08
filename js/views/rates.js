/* ============================================================
   Daily rates — set the metal rate per gram for every category,
   see the up/down against the previous entry, and adjust the
   default making charge at the same time.
   Nothing here is fetched from anywhere: rates are always typed
   in by hand, exactly as the shop decides them each morning.
   ============================================================ */
var Rates = (function () {
  'use strict';

  var date = U.today();

  function render(root) {
    App.actions(
      '<input type="date" id="rateDate" value="' + date + '" style="width:auto">' +
      '<button class="btn" id="copyPrev">Copy previous</button>' +
      '<button class="btn primary" id="saveRates">Save rates</button>'
    );

    var base = Store.base24kCat();
    var base24Rate = base ? Store.rateOn(base.id, date) : 0;

    var rows = Store.activeCats().map(function (c) {
      var rec = Store.rateRecordOn(c.id, date);
      var setToday = rec && rec.date === date;
      var cur = rec ? rec.rate : '';
      var prev = Store.prevRate(c.id, date);
      var diff = (prev == null || !cur) ? null : U.r2(cur - prev);
      var arrow = diff == null ? '<span class="flat">—</span>'
        : diff > 0 ? '<span class="up">▲ ' + U.money(diff, 2) + '</span>'
        : diff < 0 ? '<span class="down">▼ ' + U.money(Math.abs(diff), 2) + '</span>'
        : '<span class="flat">no change</span>';

      return '<tr data-cat="' + U.esc(c.id) + '">' +
        '<td><b>' + U.esc(c.name) + '</b>' +
          '<div class="hint">' + U.esc(c.purity !== '—' ? c.purity : '') +
          (c.khamgaon ? ' • Khamgaon pure' : '') + '</div></td>' +
        '<td><span class="tag ' + c.metal + '">' + (c.metal === 'gold' ? 'Gold' : 'Silver') + '</span></td>' +
        '<td style="width:140px"><input type="number" step="any" inputmode="decimal" class="rt" ' +
          'value="' + (setToday ? cur : '') + '" placeholder="' + (cur || '0') + '"></td>' +
        '<td class="num">' + (prev != null ? U.money(prev, 2) : '—') + '</td>' +
        '<td class="num">' + arrow + '</td>' +
        '<td style="width:130px"><input type="number" step="any" inputmode="decimal" class="mk" ' +
          'value="' + U.num(c.making) + '"></td>' +
        '<td>' + (setToday ? '<span class="tag ok">set today</span>'
                : rec ? '<span class="tag warn">from ' + U.dmy(rec.date) + '</span>'
                : '<span class="tag bad">not set</span>') + '</td>' +
        '</tr>';
    }).join('');

    root.innerHTML =
      (base ? '<div class="card card-pad" style="margin-bottom:12px;border-color:var(--gold-line);background:var(--gold-soft)">' +
        '<div class="row">' +
          '<div class="field" style="max-width:220px"><label class="f">Today\'s 24K gold rate ₹/g</label>' +
            '<input type="number" step="any" inputmode="decimal" id="rate24k" value="' + (base24Rate || '') + '" placeholder="e.g. 15650"></div>' +
          '<button class="btn gold" id="apply24k" style="margin-top:18px">Fill all gold purities →</button>' +
          '<div class="spacer"></div>' +
          '<div id="derivedPreview" class="hint" style="text-align:right;max-width:60%"></div>' +
        '</div>' +
        '<div class="hint" style="margin-top:6px">Each purity uses its own percentage of 24K — 22K is set to <b>92%</b> ' +
          '(8% less than 24K). Change any percentage in Settings → Categories. ' +
          'You can still overwrite a single rate in the table below before saving.</div>' +
      '</div>' : '') +
      '<div class="card" style="margin-bottom:12px">' +
        '<div class="card-head"><h3>Rates for ' + U.dmy(date) + '</h3>' +
          '<span class="hint">Leave a rate blank to keep the previous one. Making charge is ₹ per gram.</span></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
          '<th>Category</th><th>Metal</th><th>Rate ₹/g</th><th class="num">Previous</th>' +
          '<th class="num">Change</th><th>Making ₹/g</th><th>Status</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h3>Rate history</h3>' +
          '<select id="histCat" style="width:auto;max-width:260px">' +
            Store.activeCats().map(function (c) { return '<option value="' + U.esc(c.id) + '">' + U.esc(c.name) + '</option>'; }).join('') +
          '</select></div>' +
        '<div id="histBody"></div>' +
      '</div>';

    U.$('#rateDate').onchange = function () { date = this.value || U.today(); App.render(); };
    U.$('#saveRates').onclick = function () { save(root); };
    U.$('#copyPrev').onclick = function () { copyPrevious(root); };

    // --- 24K drives every other gold purity ---
    var box24 = U.$('#rate24k', root);
    if (box24) {
      var preview = function () {
        var v = U.num(box24.value);
        var el = U.$('#derivedPreview', root);
        if (!v) { el.innerHTML = 'Type the 24K rate to see the others.'; return; }
        el.innerHTML = Store.deriveGoldRates(v).filter(function (d) { return !d.isBase; })
          .map(function (d) { return '<b>' + U.esc(d.cat.short) + '</b> ' + U.money(d.rate, 0); })
          .join(' &nbsp;•&nbsp; ');
      };
      box24.addEventListener('input', preview);
      box24.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); fill24k(root, box24); }
      });
      U.$('#apply24k', root).onclick = function () { fill24k(root, box24); };
      preview();
    }
    U.$('#histCat', root).onchange = function () { history(root, this.value); };
    history(root, Store.activeCats()[0] && Store.activeCats()[0].id);

    // Enter moves to the next rate box — fast morning data entry
    U.$$('.rt,.mk', root).forEach(function (el, i, arr) {
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var nx = arr[i + 1];
        if (nx) { nx.focus(); nx.select(); } else { save(root); }
      });
    });
  }

  /**
   * Fill the gold rate boxes from the 24K figure. Nothing is written to the
   * books until Save is pressed, so a wrong 24K entry is harmless and any
   * single purity can still be corrected by hand first.
   */
  function fill24k(root, box24) {
    var v = U.num(box24.value);
    if (!v) { UI.toast('Enter the 24K rate first', 'bad'); return; }
    var list = Store.deriveGoldRates(v);
    var n = 0;
    list.forEach(function (d) {
      var tr = U.$('tr[data-cat="' + d.cat.id + '"]', root);
      if (!tr) return;
      tr.querySelector('.rt').value = d.rate;
      n++;
    });
    UI.toast(n + ' gold rates filled in — check them, then press Save rates', 'ok', 3200);
  }

  function copyPrevious(root) {
    U.$$('tr[data-cat]', root).forEach(function (tr) {
      var box = tr.querySelector('.rt');
      if (box.value !== '') return;
      var prev = Store.rateOn(tr.dataset.cat, date);
      if (prev) box.value = prev;
    });
    UI.toast('Filled from the last known rate — edit and save');
  }

  function save(root) {
    var jobs = [], n = 0;
    U.$$('tr[data-cat]', root).forEach(function (tr) {
      var id = tr.dataset.cat;
      var cat = Store.catById(id);
      var rv = tr.querySelector('.rt').value;
      var mv = tr.querySelector('.mk').value;

      if (rv !== '' && U.num(rv) >= 0) { jobs.push(Store.setRate(id, date, U.num(rv))); n++; }
      if (cat && mv !== '' && U.num(mv) !== U.num(cat.making)) {
        cat.making = U.num(mv);
        jobs.push(Store.saveCategory(cat));
      }
    });
    Promise.all(jobs).then(function () {
      UI.toast(n ? n + ' rate' + (n === 1 ? '' : 's') + ' saved for ' + U.dmy(date) : 'Making charges saved', 'ok');
      App.refreshChrome();
      App.render();
    });
  }

  function history(root, catId) {
    var box = U.$('#histBody', root);
    if (!catId) { box.innerHTML = '<div class="empty">No category.</div>'; return; }
    var list = Store.S.rates.filter(function (r) { return r.categoryId === catId; })
      .sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 60);
    if (!list.length) { box.innerHTML = '<div class="empty">No rates recorded for this category yet.</div>'; return; }

    box.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>Date</th><th class="num">Rate ₹/g</th><th class="num">Change</th><th></th>' +
      '</tr></thead><tbody>' +
      list.map(function (r, i) {
        var p = list[i + 1];
        var d = p ? U.r2(r.rate - p.rate) : null;
        var pct = p && p.rate ? U.r2(d / p.rate * 100) : null;
        return '<tr><td>' + U.dmy(r.date) + '</td>' +
          '<td class="num"><b>' + U.money(r.rate, 2) + '</b></td>' +
          '<td class="num">' + (d == null ? '—' : d > 0 ? '<span class="up">▲ ' + U.money(d, 2) + '</span>'
            : d < 0 ? '<span class="down">▼ ' + U.money(Math.abs(d), 2) + '</span>' : '<span class="flat">0.00</span>') + '</td>' +
          '<td class="num">' + (pct == null ? '' : '<span class="hint">' + (pct > 0 ? '+' : '') + pct + '%</span>') + '</td>' +
          '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  return { title: 'Daily Rates', icon: '📈', render: render, get date() { return date; } };
})();
