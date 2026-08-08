/* ============================================================
   Settings — shop details, categories & default making charges,
   GST defaults, bill terms, and backup / restore.
   ============================================================ */
var Settings = (function () {
  'use strict';

  var tab = 'shop';

  function render(root) {
    App.actions('<button class="btn primary" id="stSave">Save settings</button>');
    var s = Store.S.settings;

    root.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px">' +
        '<div class="seg" id="stTabs">' +
          [['shop', 'Shop & bill'], ['cats', 'Categories & making'], ['gst', 'GST & terms'], ['data', 'Backup & data']]
            .map(function (x) { return '<button data-t="' + x[0] + '"' + (tab === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') +
        '</div>' +
      '</div>' +
      '<div id="stBody"></div>';

    U.on(root, 'click', '#stTabs button', function (e, t) { tab = t.dataset.t; App.render(); });
    panel(U.$('#stBody', root), s);
    U.$('#stSave').onclick = function () { save(root); };
  }

  function panel(box, s) {
    if (tab === 'cats') return catsPanel(box);
    if (tab === 'gst') return gstPanel(box, s);
    if (tab === 'data') return dataPanel(box);
    return shopPanel(box, s);
  }

  /* ---------------- shop ---------------- */

  function shopPanel(box, s) {
    box.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px">' +
        '<h3 style="font-size:14px;margin-bottom:10px">Shop details</h3>' +
        '<div class="grid g3">' +
          UI.field('Shop name', UI.input('shopName', s.shopName)) +
          UI.field('Tagline', UI.input('tagline', s.tagline)) +
          UI.field('Phone', UI.input('phone', s.phone)) +
        '</div>' +
        '<div class="grid g3" style="margin-top:9px">' +
          UI.field('Address', UI.input('address', s.address)) +
          UI.field('City / PIN', UI.input('city', s.city)) +
          UI.field('Email', UI.input('email', s.email)) +
        '</div>' +
        '<div class="grid g3" style="margin-top:9px">' +
          UI.field('GSTIN', UI.input('gstin', s.gstin)) +
          UI.field('PAN', UI.input('pan', s.pan)) +
          UI.field('Short name for tags', UI.input('tagShopShort', s.tagShopShort), 'Fits on a small jewellery tag') +
        '</div>' +
        '<div class="grid g2" style="margin-top:12px">' +
          '<div><label class="f">Shop logo (prints on bills and the order sheet)</label>' + UI.imagePickerHtml('logoImg') + '</div>' +
          '<div>' + UI.field('Bank details on bill', UI.textarea('bankDetails', s.bankDetails, { rows: 4, placeholder: 'Bank, A/c no., IFSC, UPI id…' })) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="card card-pad">' +
        '<h3 style="font-size:14px;margin-bottom:10px">Numbering &amp; printing</h3>' +
        '<div class="grid g4">' +
          UI.field('Bill prefix', UI.input('billPrefix', s.billPrefix)) +
          UI.field('Order prefix', UI.input('orderPrefix', s.orderPrefix)) +
          UI.field('Item code prefix', UI.input('itemPrefix', s.itemPrefix)) +
          UI.field('Purchase prefix', UI.input('purchasePrefix', s.purchasePrefix)) +
        '</div>' +
        '<div class="grid g4" style="margin-top:9px">' +
          UI.field('Default bill format', UI.select('billFormat', s.billFormat, [
            { value: 'a4', label: 'A4 tax invoice' }, { value: 'thermal', label: '80 mm thermal slip' }
          ])) +
          UI.field('Default tag format', UI.select('tagFormat', s.tagFormat, [
            { value: 'label', label: 'Label roll 76×13 mm' }, { value: 'sheet', label: 'A4 sheet 45×26 mm' }
          ])) +
          '<div class="field"><label class="f">Item photos on bill</label>' +
            '<div style="padding-top:7px">' + UI.check('showItemImages', s.showItemImages !== false, 'Print item photos') + '</div></div>' +
          UI.field('Footer note', UI.input('footerNote', s.footerNote)) +
        '</div>' +
        '<div class="grid g4" style="margin-top:9px">' +
          UI.field('Next bill number', UI.numInput('_cBill', Store.peekCounter('bill')), 'Changes where numbering continues from') +
          UI.field('Next order number', UI.numInput('_cOrder', Store.peekCounter('order'))) +
          UI.field('Next item code', UI.numInput('_cItem', Store.peekCounter('item'))) +
          UI.field('Next purchase number', UI.numInput('_cPurchase', Store.peekCounter('purchase'))) +
        '</div>' +
      '</div>';

    UI.bindImagePicker(box, 'logoImg', {
      initial: s.logo, max: 1, size: 400, quality: 0.85,
      onChange: function (l) { s.logo = l[0] || ''; }
    });
  }

  /* ---------------- categories ---------------- */

  function catsPanel(box) {
    var cats = Store.S.categories.slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
    box.innerHTML =
      '<div class="card">' +
        '<div class="card-head"><h3>Categories &amp; default making charges</h3>' +
          '<span class="hint">Gold ₹200/g • Silver ₹4/g • Khamgaon ₹80/g — change any of them here or on the Rates screen</span>' +
          '<button class="btn sm primary" id="catAdd">+ Add category</button></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
          '<th>Name</th><th>Metal</th><th>Purity</th><th>Tag short</th>' +
          '<th>% of 24K</th><th>Wastage %</th><th>Making</th><th>Type</th>' +
          '<th>Today\'s rate</th><th>Active</th><th></th>' +
        '</tr></thead><tbody>' +
        cats.map(function (c) {
          var isGold = c.metal === 'gold';
          var isBase = !!c.base24k;
          return '<tr data-cat="' + U.esc(c.id) + '">' +
            '<td><input data-k="name" value="' + U.esc(c.name) + '" style="min-width:150px"></td>' +
            '<td>' + UI.select('', c.metal, [{ value: 'gold', label: 'Gold' }, { value: 'silver', label: 'Silver' }])
              .replace('<select id="" name=""', '<select data-k="metal"') + '</td>' +
            '<td><input data-k="purity" value="' + U.esc(c.purity) + '" style="width:70px"></td>' +
            '<td><input data-k="short" value="' + U.esc(c.short || '') + '" style="width:70px"></td>' +
            '<td>' + (isGold
              ? '<input type="number" step="any" data-k="pctOf24k" value="' + U.num(c.pctOf24k) + '" style="width:80px"' +
                (isBase ? ' readonly title="this is the rate you type in"' : '') + '>'
              : '<span class="hint">—</span>') + '</td>' +
            '<td>' + (c.allowWastage === false
              ? '<span class="tag">no wastage</span>'
              : '<input type="number" step="any" data-k="wastage" value="' + U.num(c.wastage) + '" style="width:80px">') + '</td>' +
            '<td><input type="number" step="any" data-k="making" value="' + U.num(c.making) + '" style="width:90px"></td>' +
            '<td>' + UI.select('', c.makingMode || 'per_gram', [
              { value: 'per_gram', label: '₹/g' }, { value: 'percent', label: '%' }, { value: 'fixed', label: 'Fixed' }
            ]).replace('<select id="" name=""', '<select data-k="makingMode"') + '</td>' +
            '<td class="num">' + (Store.rateOn(c.id, U.today()) ? U.money(Store.rateOn(c.id, U.today()), 2) : '<span class="tag bad">not set</span>') + '</td>' +
            '<td><input type="checkbox" data-k="active"' + (c.active !== false ? ' checked' : '') + '></td>' +
            '<td class="num"><button class="btn sm danger" data-delcat="' + U.esc(c.id) + '">✕</button></td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="card-pad hint">Changes here save as you type. <b>% of 24K</b> is what the Rates screen uses when ' +
          'you enter the 24K rate — 22K is 92%, i.e. 8% less than 24K. <b>Wastage %</b> is the default for new items in ' +
          'that category and can be changed on any single line. A category that has stock or bills against it cannot be ' +
          'deleted — switch it off instead.</div>' +
      '</div>';

    var upd = function (e, t) {
      var id = t.closest('tr').dataset.cat;
      var c = Store.catById(id);
      if (!c) return;
      var k = t.dataset.k;
      c[k] = t.type === 'checkbox' ? t.checked : (t.type === 'number' ? U.num(t.value) : t.value);
      if (k === 'name') c.khamgaon = /khamgaon/i.test(c.name);
      Store.saveCategory(c);
    };
    U.on(box, 'change', '[data-k]', upd);
    U.on(box, 'input', '[data-k]', U.debounce(upd, 400));

    U.$('#catAdd', box).onclick = function () { addCat(); };
    U.on(box, 'click', '[data-delcat]', function (e, t) {
      var id = t.dataset.delcat;
      var used = Store.S.items.some(function (i) { return i.categoryId === id; }) ||
                 Store.S.bills.some(function (b) { return (b.lines || []).some(function (l) { return l.categoryId === id; }); });
      if (used) { UI.toast('In use — switch it off instead of deleting', 'bad', 3000); return; }
      UI.confirm('Delete this category?', { ok: 'Delete', danger: true }).then(function (ok) {
        if (ok) Store.delCategory(id).then(function () { App.render(); });
      });
    });
  }

  function addCat() {
    UI.open({
      title: 'Add category', size: 'narrow',
      html: '<div class="grid g2">' +
        UI.field('Name', UI.input('name', '', { focus: true, placeholder: 'e.g. Gold 22K Antique' })) +
        UI.field('Metal', UI.select('metal', 'gold', [{ value: 'gold', label: 'Gold' }, { value: 'silver', label: 'Silver' }])) +
        UI.field('Purity', UI.input('purity', '916')) +
        UI.field('Tag short code', UI.input('short', '')) +
        UI.field('Making charge', UI.numInput('making', 200)) +
        UI.field('Making type', UI.select('makingMode', 'per_gram', [
          { value: 'per_gram', label: '₹ per gram' }, { value: 'percent', label: '% of metal' }, { value: 'fixed', label: 'Fixed ₹' }
        ])) +
        '</div>',
      buttons: [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', act: function (b) {
        var f = UI.readForm(b);
        if (!f.name) { UI.toast('Name is required', 'bad'); return false; }
        var c = {
          id: U.uid('cat_'), name: f.name, metal: f.metal, purity: f.purity || '—',
          short: f.short || f.name.slice(0, 4).toUpperCase(), hsn: '7113',
          making: U.num(f.making), makingMode: f.makingMode, active: true,
          khamgaon: /khamgaon/i.test(f.name),
          sort: Store.S.categories.length
        };
        return Store.saveCategory(c).then(function () { UI.toast('Category added', 'ok'); App.render(); return true; });
      } }]
    });
  }

  /* ---------------- GST & terms ---------------- */

  function gstPanel(box, s) {
    box.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px">' +
        '<h3 style="font-size:14px;margin-bottom:4px">GST defaults</h3>' +
        '<div class="hint" style="margin-bottom:10px">These only pre-fill a new bill — every rate stays editable on the bill itself.</div>' +
        '<div style="margin-bottom:10px">' + UI.check('gstEnabled', s.gstEnabled, 'Charge GST on new bills by default') + '</div>' +
        '<div class="grid g4">' +
          UI.field('Default type', UI.select('gstMode', s.gstMode, [
            { value: 'cgst_sgst', label: 'CGST + SGST' }, { value: 'igst', label: 'IGST' }
          ])) +
          UI.field('CGST %', UI.numInput('cgst', s.cgst)) +
          UI.field('SGST %', UI.numInput('sgst', s.sgst)) +
          UI.field('IGST %', UI.numInput('igst', s.igst)) +
        '</div>' +
        '<div class="grid g3" style="margin-top:9px">' +
          UI.field('HSN for the tax summary', UI.input('shopHsn', s.shopHsn),
            'Items now carry a HUID instead. Leave blank to drop the tax-summary block.') +
          UI.field('GST note on bill', UI.input('gstNote', s.gstNote)) +
          '<div class="field"><label class="f">Making charge is calculated on</label>' +
            UI.select('makingOnNetWeight', s.makingOnNetWeight ? '1' : '', [
              { value: '', label: 'Weight after wastage (2.2 g)' },
              { value: '1', label: 'Original net weight (2 g)' }
            ]) +
            '<div class="hint">2 g + 10% wastage, rate 14,350, making 100/g → ' +
              (s.makingOnNetWeight ? '<b>₹31,770</b>' : '<b>₹31,790</b>') + '</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="card card-pad">' +
        '<h3 style="font-size:14px;margin-bottom:10px">Terms &amp; conditions printed on every bill</h3>' +
        UI.textarea('terms', s.terms, { rows: 9 }) +
        '<div class="row" style="margin-top:9px">' +
          '<button class="btn sm" id="termsReset">Restore the standard wording</button></div>' +
      '</div>';
    U.$('#termsReset', box).onclick = function () {
      U.$('#terms', box).value = Store.DEFAULT_TERMS;
      UI.toast('Standard terms loaded — press Save settings');
    };
  }

  /* ---------------- backup ---------------- */

  function dataPanel(box) {
    var S = Store.S;
    box.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px">' +
        '<h3 style="font-size:14px;margin-bottom:10px">Your data</h3>' +
        '<div class="grid g4">' +
          '<div class="stat"><div class="lbl">Stock items</div><div class="val">' + S.items.length + '</div></div>' +
          '<div class="stat"><div class="lbl">Bills</div><div class="val">' + S.bills.length + '</div></div>' +
          '<div class="stat"><div class="lbl">Orders</div><div class="val">' + S.orders.length + '</div></div>' +
          '<div class="stat"><div class="lbl">Rate entries</div><div class="val">' + S.rates.length + '</div></div>' +
        '</div>' +
        '<div class="hint" style="margin-top:10px" id="stEstimate">Storage: ' +
          (DB.mode === 'idb' ? 'browser database (IndexedDB)' : 'browser localStorage — limited to about 5 MB, so keep photos few') + '</div>' +
      '</div>' +
      '<div class="card card-pad" style="margin-bottom:12px">' +
        '<h3 style="font-size:14px;margin-bottom:4px">Backup</h3>' +
        '<div class="hint" style="margin-bottom:10px">Everything lives in this browser on this device. Take a backup regularly and keep the file on a pendrive or in Google Drive — that same file also moves your data to another PC or phone.</div>' +
        '<div class="row">' +
          '<button class="btn primary" id="bkExport">⬇ Download backup (.json)</button>' +
          '<button class="btn" id="bkImport">⬆ Restore from backup</button>' +
          '<input type="file" accept=".json,application/json" id="bkFile" class="hidden">' +
        '</div>' +
      '</div>' +
      '<div class="card card-pad">' +
        '<h3 style="font-size:14px;margin-bottom:4px">Danger zone</h3>' +
        '<div class="hint" style="margin-bottom:10px">Clears every bill, item, order and rate from this device. Take a backup first.</div>' +
        '<button class="btn danger" id="bkWipe">Erase all data</button>' +
      '</div>';

    DB.estimate().then(function (e) {
      if (!e || !e.usage) return;
      var el = U.$('#stEstimate', box);
      if (el) el.textContent += ' • using ' + (e.usage / 1048576).toFixed(1) + ' MB';
    });

    U.$('#bkExport', box).onclick = exportAll;
    U.$('#bkImport', box).onclick = function () { U.$('#bkFile', box).click(); };
    U.$('#bkFile', box).onchange = function () { importFile(this.files[0]); this.value = ''; };
    U.$('#bkWipe', box).onclick = wipe;
  }

  function exportAll() {
    var S = Store.S;
    var payload = {
      _app: 'jewellery-billing', _version: 1, _exportedAt: U.stamp(),
      settings: S.settings, categories: S.categories, rates: S.rates, items: S.items,
      bills: S.bills, purchases: S.purchases, orders: S.orders, counters: S.counters
    };
    U.download('jewellery-backup-' + U.today() + '.json', JSON.stringify(payload));
    UI.toast('Backup downloaded', 'ok');
  }

  function importFile(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var data;
      try { data = JSON.parse(fr.result); } catch (e) { UI.toast('That file is not a valid backup', 'bad'); return; }
      if (!data || data._app !== 'jewellery-billing') { UI.toast('That file is not a backup from this app', 'bad'); return; }
      UI.confirm('Restore this backup from <b>' + U.esc(String(data._exportedAt || '').slice(0, 10)) + '</b>?<br><br>' +
        'It contains <b>' + (data.items || []).length + '</b> items, <b>' + (data.bills || []).length + '</b> bills and <b>' +
        (data.orders || []).length + '</b> orders.<br><br>Everything currently on this device will be replaced.',
        { ok: 'Restore', danger: true }).then(function (ok) {
        if (!ok) return;
        DB.clearAll().then(function () {
          var jobs = [
            DB.put('meta', Object.assign({ id: 'settings' }, data.settings || {})),
            DB.putMany('categories', data.categories || []),
            DB.putMany('rates', data.rates || []),
            DB.putMany('items', data.items || []),
            DB.putMany('bills', data.bills || []),
            DB.putMany('purchases', data.purchases || []),
            DB.putMany('orders', data.orders || []),
            DB.putMany('counters', Object.keys(data.counters || {}).map(function (k) {
              return { id: k, value: data.counters[k] };
            }))
          ];
          return Promise.all(jobs);
        }).then(function () {
          UI.toast('Restored — reloading', 'ok');
          setTimeout(function () { location.reload(); }, 800);
        }).catch(function (e) { UI.toast(e.message || 'Restore failed', 'bad'); });
      });
    };
    fr.readAsText(file);
  }

  function wipe() {
    UI.confirm('Erase <b>all</b> data on this device? This cannot be undone.', { ok: 'Erase everything', danger: true })
      .then(function (ok) {
        if (!ok) return;
        return UI.confirm('Really erase everything? Make sure you have a backup file.', { ok: 'Yes, erase', danger: true });
      }).then(function (ok) {
        if (!ok) return;
        DB.clearAll().then(function () { location.reload(); });
      });
  }

  /* ---------------- save ---------------- */

  function save(root) {
    var s = Store.S.settings;
    var f = UI.readForm(root);
    Object.keys(f).forEach(function (k) {
      if (k.charAt(0) === '_') return;
      if (s[k] !== undefined || ['shopName', 'tagline'].indexOf(k) >= 0) s[k] = f[k];
    });
    // this one comes back from a <select> as '' or '1'
    if (f.makingOnNetWeight !== undefined) s.makingOnNetWeight = (f.makingOnNetWeight === '1' || f.makingOnNetWeight === true);
    // counters (shown only on the Shop tab)
    [['_cBill', 'bill'], ['_cOrder', 'order'], ['_cItem', 'item'], ['_cPurchase', 'purchase']].forEach(function (p) {
      if (f[p[0]] === '' || f[p[0]] == null) return;
      var want = Math.max(1, Math.floor(U.num(f[p[0]])));
      Store.S.counters[p[1]] = want - 1;
      DB.put('counters', { id: p[1], value: want - 1 });
    });
    Store.saveSettings().then(function () {
      UI.toast('Settings saved', 'ok');
      App.refreshChrome();
      App.render();
    });
  }

  return { title: 'Settings', icon: '⚙️', render: render };
})();
