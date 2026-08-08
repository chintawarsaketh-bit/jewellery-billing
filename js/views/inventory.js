/* ============================================================
   Inventory — stock items, their photos, and the barcode tags
   that get tied onto each ornament.
   ============================================================ */
var Inventory = (function () {
  'use strict';

  var q = '', fMetal = '', fCat = '', fStatus = 'in_stock';
  var picked = {};      // id -> true, for batch tag printing

  /* ---------------- list ---------------- */

  function filtered() {
    var s = q.trim().toLowerCase();
    return Store.S.items.filter(function (it) {
      if (fStatus && fStatus !== 'all') {
        if (fStatus === 'in_stock' && (it.status === 'sold' || it.status === 'returned_supplier')) return false;
        if (fStatus === 'sold' && it.status !== 'sold') return false;
      }
      var cat = Store.catById(it.categoryId) || {};
      if (fMetal && cat.metal !== fMetal) return false;
      if (fCat && it.categoryId !== fCat) return false;
      if (!s) return true;
      return (it.code + ' ' + (it.name || '') + ' ' + (cat.name || '') + ' ' +
              (it.supplier || '') + ' ' + (it.location || '') + ' ' + (it.stoneDesc || ''))
             .toLowerCase().indexOf(s) >= 0;
    }).sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
  }

  function render(root) {
    App.actions(
      '<button class="btn" id="invCam">📷 Scan</button>' +
      '<button class="btn" id="invTags">🏷️ Print tags</button>' +
      '<button class="btn primary" id="invAdd">+ Add item</button>'
    );

    var list = filtered();
    var sum = Store.sumWt(list);

    root.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px">' +
        '<div class="row">' +
          '<div class="searchbar"><input id="invQ" placeholder="Search or scan barcode…" value="' + U.esc(q) + '"></div>' +
          '<select id="invMetal" style="width:auto"><option value="">All metals</option>' +
            '<option value="gold"' + (fMetal === 'gold' ? ' selected' : '') + '>Gold</option>' +
            '<option value="silver"' + (fMetal === 'silver' ? ' selected' : '') + '>Silver</option></select>' +
          '<select id="invCat" style="width:auto;max-width:210px">' +
            UI.catOptions(fMetal, true).map(function (o) {
              return '<option value="' + U.esc(o.value) + '"' + (o.value === fCat ? ' selected' : '') + '>' + U.esc(o.label) + '</option>';
            }).join('') + '</select>' +
          '<select id="invStatus" style="width:auto">' +
            '<option value="in_stock"' + (fStatus === 'in_stock' ? ' selected' : '') + '>In stock</option>' +
            '<option value="sold"' + (fStatus === 'sold' ? ' selected' : '') + '>Sold</option>' +
            '<option value="all"' + (fStatus === 'all' ? ' selected' : '') + '>All</option></select>' +
        '</div>' +
        '<div class="row" style="margin-top:9px;font-size:13px;color:var(--muted)">' +
          '<span><b>' + list.length + '</b> items</span><span>•</span>' +
          '<span>Gross <b>' + U.wt(sum.gross) + ' g</b></span><span>•</span>' +
          '<span>Net <b>' + U.wt(sum.net) + ' g</b></span><span>•</span>' +
          '<span><b>' + sum.qty + '</b> pieces</span>' +
          '<span class="spacer"></span>' +
          '<span id="pickCount" class="tag"></span>' +
          '<button class="btn sm ghost" id="pickAll">Select all</button>' +
          '<button class="btn sm ghost" id="pickNone">Clear</button>' +
        '</div>' +
      '</div>' +
      '<div class="card"><div class="tbl-wrap">' + table(list) + '</div></div>';

    var qEl = U.$('#invQ', root);
    qEl.oninput = U.debounce(function () { q = qEl.value; App.render(); }, 220);
    qEl.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var hit = Store.findItemByCode(qEl.value.trim());
      if (hit) { q = ''; edit(hit.id); }
    });
    U.$('#invMetal', root).onchange = function () { fMetal = this.value; fCat = ''; App.render(); };
    U.$('#invCat', root).onchange = function () { fCat = this.value; App.render(); };
    U.$('#invStatus', root).onchange = function () { fStatus = this.value; App.render(); };
    U.$('#invAdd').onclick = function () { edit(null); };
    U.$('#invTags').onclick = function () { tagDialog(list); };
    U.$('#invCam').onclick = function () {
      Scan.open({
        title: 'Scan a tag to open the item',
        onCode: function (code) {
          var hit = Store.findItemByCode(code);
          if (hit) { setTimeout(function () { edit(hit.id); }, 120); }
          else UI.toast('No item with code ' + code, 'bad');
        }
      });
    };
    U.$('#pickAll', root).onclick = function () { list.forEach(function (i) { picked[i.id] = true; }); App.render(); };
    U.$('#pickNone', root).onclick = function () { picked = {}; App.render(); };

    U.on(root, 'click', '[data-edit]', function (e, t) { edit(t.dataset.edit); });
    U.on(root, 'change', '.pick', function (e, t) {
      if (t.checked) picked[t.dataset.id] = true; else delete picked[t.dataset.id];
      updateCount(root);
    });
    updateCount(root);
  }

  function updateCount(root) {
    var n = Object.keys(picked).length;
    var el = U.$('#pickCount', root);
    if (el) el.textContent = n ? n + ' selected for tags' : 'none selected';
  }

  function table(list) {
    if (!list.length) return '<div class="empty">No items. Use <b>+ Add item</b>, or record a purchase to bring stock in.</div>';
    return '<table class="tbl"><thead><tr>' +
      '<th style="width:34px"></th><th style="width:52px"></th><th>Item</th><th>Category</th>' +
      '<th class="num">Gross</th><th class="num">Stone</th><th class="num">Net</th>' +
      '<th class="num">Making</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map(function (it) {
        var cat = Store.catById(it.categoryId) || {};
        var gross = U.num(it.grossWt);
        var stone = it.stoneMode && it.stoneMode !== 'none' ? U.num(it.stoneWt) : 0;
        var net = it.stoneMode === 'excl' ? U.r3(gross - stone) : U.r3(gross);
        var mk = it.makingRate != null && it.makingRate !== '' ? U.num(it.makingRate) : U.num(cat.making);
        return '<tr>' +
          '<td><input type="checkbox" class="pick" data-id="' + U.esc(it.id) + '"' + (picked[it.id] ? ' checked' : '') + '></td>' +
          '<td>' + (it.image ? '<img class="thumb" src="' + it.image + '">' : '<div class="thumb"></div>') + '</td>' +
          '<td><b>' + U.esc(it.name || cat.name || 'Item') + '</b>' +
            '<div class="hint mono">' + U.esc(it.code) + (it.qty > 1 ? ' • ' + it.qty + ' pcs' : '') + '</div></td>' +
          '<td><span class="tag ' + (cat.metal || '') + '">' + U.esc(cat.name || '—') + '</span></td>' +
          '<td class="num">' + U.wt(gross) + '</td>' +
          '<td class="num">' + (stone ? U.wt(stone) + (it.stoneMode === 'excl' ? ' ↓' : ' ⊂') : '—') + '</td>' +
          '<td class="num"><b>' + U.wt(net) + '</b></td>' +
          '<td class="num">' + (it.makingMode === 'percent' ? mk + '%' : '₹' + U.money(mk, 0) + (it.makingMode === 'fixed' ? '' : '/g')) + '</td>' +
          '<td>' + statusTag(it) + '</td>' +
          '<td class="num"><button class="btn sm" data-edit="' + U.esc(it.id) + '">Open</button></td>' +
          '</tr>';
      }).join('') + '</tbody></table>';
  }

  function statusTag(it) {
    if (it.status === 'sold') return '<span class="tag bad">sold</span>';
    if (it.status === 'returned_supplier') return '<span class="tag">returned</span>';
    return '<span class="tag ok">in stock</span>';
  }

  /* ---------------- add / edit ---------------- */

  function edit(id) {
    var it = id ? Store.itemById(id) : null;
    var isNew = !it;
    if (isNew) {
      var c0 = Store.activeCats()[0] || {};
      it = {
        id: U.uid('it_'), code: '', name: '', categoryId: c0.id, grossWt: '', qty: 1,
        stoneMode: 'none', stoneWt: '', stoneDesc: '', stonePcs: '', stoneRate: '', stoneValue: '',
        makingRate: U.num(c0.making), makingMode: c0.makingMode || 'per_gram',
        wastage: U.num(c0.wastage), huid: '',
        supplier: '', location: '', purchaseValue: '', image: '',
        status: 'in_stock', stockDate: U.today(), createdAt: U.stamp()
      };
    }
    var img = it.image || '';

    var body = UI.open({
      title: isNew ? 'Add stock item' : 'Item ' + it.code,
      size: 'wide',
      html:
        '<div class="grid g4">' +
          UI.field('Item name', UI.input('name', it.name, { placeholder: 'e.g. Ladies Ring', focus: true })) +
          UI.field('Category', UI.select('categoryId', it.categoryId, UI.catOptions())) +
          UI.field('Stock code / barcode', UI.input('code', it.code, { placeholder: isNew ? 'auto' : '', cls: 'mono' }),
            isNew ? 'Left blank, the next code is generated automatically' : '') +
          UI.field('Pieces', UI.numInput('qty', it.qty || 1, { min: 1 })) +
        '</div>' +
        '<fieldset style="margin-top:12px"><legend>Weight</legend>' +
          '<div class="grid g4">' +
            UI.field('Gross weight (g)', UI.numInput('grossWt', it.grossWt)) +
            UI.field('Stone', UI.select('stoneMode', it.stoneMode || 'none', [
              { value: 'none', label: 'No stone' },
              { value: 'incl', label: 'Included in weight' },
              { value: 'excl', label: 'Excluded (deduct)' }
            ])) +
            UI.field('Stone weight (g)', UI.numInput('stoneWt', it.stoneWt)) +
            UI.field('Stone pieces', UI.numInput('stonePcs', it.stonePcs)) +
          '</div>' +
          '<div class="grid g4" style="margin-top:9px">' +
            UI.field('Stone description', UI.input('stoneDesc', it.stoneDesc, { placeholder: 'CZ / American diamond…' })) +
            UI.field('Stone rate ₹/g', UI.numInput('stoneRate', it.stoneRate)) +
            UI.field('Stone value ₹', UI.numInput('stoneValue', it.stoneValue), 'Blank = weight × stone rate') +
            '<div class="field"><label class="f">Net weight</label>' +
              '<input id="netPreview" readonly class="mono"></div>' +
          '</div>' +
        '</fieldset>' +
        '<fieldset style="margin-top:12px"><legend>Making charge &amp; purchase</legend>' +
          '<div class="grid g4">' +
            UI.field('Wastage %', UI.numInput('wastage', it.wastage), 'Not used on 24K gold') +
            UI.field('Making mode', UI.select('makingMode', it.makingMode || 'per_gram', [
              { value: 'per_gram', label: '₹ per gram' },
              { value: 'percent', label: '% of metal value' },
              { value: 'fixed', label: 'Fixed ₹' }
            ])) +
            UI.field('Making charge', UI.numInput('makingRate', it.makingRate)) +
            UI.field('HUID', UI.input('huid', it.huid || '', { cls: 'mono', placeholder: 'leave blank if none' }),
              'Blank = HUID is not printed on the bill') +
            UI.field('Purchase value ₹', UI.numInput('purchaseValue', it.purchaseValue)) +
          '</div>' +
          '<div class="grid g4" style="margin-top:9px">' +
            UI.field('Supplier', UI.input('supplier', it.supplier)) +
            UI.field('Shelf / location', UI.input('location', it.location)) +
            UI.field('Stock-in date', UI.input('stockDate', it.stockDate || U.today(), { type: 'date' })) +
            UI.field('Status', UI.select('status', it.status || 'in_stock', [
              { value: 'in_stock', label: 'In stock' },
              { value: 'sold', label: 'Sold' },
              { value: 'returned_supplier', label: 'Returned to supplier' }
            ])) +
          '</div>' +
        '</fieldset>' +
        '<div class="grid g2" style="margin-top:12px">' +
          '<div><label class="f">Item photo (prints on the tag and the bill)</label>' +
            UI.imagePickerHtml('itImg') + '</div>' +
          '<div><label class="f">Tag preview</label><div id="tagPrev" class="bc-cell"></div></div>' +
        '</div>',
      buttons: [].concat(
        isNew ? [] : [{ label: 'Delete', cls: 'danger', close: false, act: function () { return doDelete(it); } }],
        isNew ? [] : [{ label: '🏷️ Print tag', close: false, act: function () { Print.tags([it], Store.S.settings.tagFormat || 'label', 1); return false; } }],
        [{ label: 'Cancel' },
         { label: isNew ? 'Add item' : 'Save', cls: 'primary', act: function (b) { return save(b, it, isNew, pick); } }]
      ),
      onOpen: function (b) {
        var refresh = function () { preview(b, it); };
        U.$$('input,select', b).forEach(function (el) { el.addEventListener('input', refresh); el.addEventListener('change', refresh); });
        U.$('#categoryId', b).addEventListener('change', function () {
          var c = Store.catById(this.value) || {};
          U.$('#makingRate', b).value = U.num(c.making);
          U.$('#makingMode', b).value = c.makingMode || 'per_gram';
          var w = U.$('#wastage', b);
          // 24K gold carries no wastage
          if (c.allowWastage === false) { w.value = 0; w.disabled = true; }
          else { w.disabled = false; if (!U.num(w.value)) w.value = U.num(c.wastage); }
          if (!U.$('#name', b).value) U.$('#name', b).value = c.name || '';
          refresh();
        });
        (function () {
          var c = Store.catById(U.$('#categoryId', b).value) || {};
          if (c.allowWastage === false) { U.$('#wastage', b).value = 0; U.$('#wastage', b).disabled = true; }
        })();
        refresh();
      }
    });

    var pick = UI.bindImagePicker(body, 'itImg', {
      initial: img, max: 1, size: 700,
      onChange: function (l) { img = l[0] || ''; it._img = img; preview(body, it); }
    });
    it._img = img;
  }

  function preview(b, it) {
    var f = UI.readForm(b);
    var gross = U.num(f.grossWt);
    var stone = f.stoneMode !== 'none' ? U.num(f.stoneWt) : 0;
    var net = f.stoneMode === 'excl' ? U.r3(gross - stone) : U.r3(gross);
    var np = U.$('#netPreview', b);
    if (np) {
      var wp = U.num(f.wastage);
      np.value = U.wt3(net) + ' g' +
        (f.stoneMode === 'excl' && stone ? ' (gross − stone)' : '') +
        (wp ? '  → +' + wp + '% = ' + U.wt3(net * (1 + wp / 100)) + ' g charged' : '');
    }

    var box = U.$('#tagPrev', b);
    if (box) {
      var tmp = {
        code: f.code || it.code || (Store.S.settings.itemPrefix || 'JW') + U.pad(Store.peekCounter('item'), 5),
        name: f.name, categoryId: f.categoryId, grossWt: gross,
        stoneMode: f.stoneMode, stoneWt: stone, image: it._img || it.image || ''
      };
      box.innerHTML = Print.tagCardHtml(tmp);
    }
  }

  function save(b, it, isNew, pick) {
    var f = UI.readForm(b);
    if (!U.num(f.grossWt)) { UI.toast('Enter the gross weight', 'bad'); return false; }
    if (f.stoneMode === 'excl' && U.num(f.stoneWt) >= U.num(f.grossWt)) {
      UI.toast('Stone weight must be less than gross weight', 'bad'); return false;
    }
    var code = (f.code || '').trim().toUpperCase();
    if (!code) code = Store.nextItemCode();
    var clash = Store.findItemByCode(code);
    if (clash && clash.id !== it.id) { UI.toast('Code ' + code + ' is already used', 'bad'); return false; }

    var cat = Store.catById(f.categoryId) || {};
    Object.assign(it, f, {
      code: code,
      name: f.name || cat.name || 'Item',
      qty: U.num(f.qty, 1) || 1,
      image: pick.get()[0] || '',
      metal: cat.metal,
      purity: cat.purity,
      huid: (f.huid || '').trim().toUpperCase(),
      wastage: cat.allowWastage === false ? 0 : U.num(f.wastage),
      updatedAt: U.stamp()
    });
    delete it.hsn;   // replaced by HUID
    if (!it.createdAt) it.createdAt = U.stamp();
    if (!it.stockDate) it.stockDate = U.today();
    if (it.status === 'sold' && !it.soldDate) it.soldDate = U.today();
    if (it.status !== 'sold') { delete it.soldDate; delete it.billId; }
    delete it._img;

    return Store.saveItem(it).then(function () {
      UI.toast(isNew ? 'Item ' + it.code + ' added' : 'Saved', 'ok');
      App.render();
      return true;
    });
  }

  function doDelete(it) {
    return UI.confirm('Delete <b>' + U.esc(it.code) + ' — ' + U.esc(it.name) + '</b>? This cannot be undone.',
      { ok: 'Delete', danger: true }).then(function (ok) {
      if (!ok) return false;
      return Store.delItem(it.id).then(function () {
        delete picked[it.id];
        UI.toast('Item deleted');
        UI.close();
        App.render();
        return false;
      });
    });
  }

  /* ---------------- tag printing ---------------- */

  function tagDialog(visible) {
    var ids = Object.keys(picked);
    var items = ids.length
      ? ids.map(Store.itemById).filter(Boolean)
      : visible.slice(0, 40);
    if (!items.length) { UI.toast('Nothing to print', 'bad'); return; }

    var fmt = Store.S.settings.tagFormat || 'label';
    UI.open({
      title: 'Print barcode tags — ' + items.length + ' item' + (items.length === 1 ? '' : 's'),
      size: 'wide',
      html:
        '<div class="row" style="margin-bottom:10px">' +
          '<div class="seg" id="fmtSeg">' +
            '<button data-f="label"' + (fmt === 'label' ? ' class="on"' : '') + '>Label roll (76×13 mm)</button>' +
            '<button data-f="sheet"' + (fmt === 'sheet' ? ' class="on"' : '') + '>A4 sheet (45×26 mm)</button>' +
          '</div>' +
          '<div class="field" style="width:120px"><label class="f">Copies each</label>' +
            UI.numInput('copies', 1, { min: 1 }) + '</div>' +
          (ids.length ? '' : '<span class="hint">Nothing was ticked — showing the first ' + items.length + ' filtered items.</span>') +
        '</div>' +
        '<div class="bc-grid" id="tagPrevGrid"></div>',
      buttons: [
        { label: 'Close' },
        { label: '🖨️ Print', cls: 'primary', close: false, act: function (b) {
            Print.tags(items, fmt, U.num(U.$('#copies', b).value, 1));
            Store.S.settings.tagFormat = fmt; Store.saveSettings();
            return false;
          } }
      ],
      onOpen: function (b) {
        var draw = function () {
          U.$('#tagPrevGrid', b).innerHTML = items.slice(0, 24).map(function (it) {
            return '<div class="bc-cell">' + (fmt === 'label' ? Print.tagLabelHtml(it) : Print.tagCardHtml(it)) + '</div>';
          }).join('');
        };
        U.on(b, 'click', '#fmtSeg button', function (e, t) {
          fmt = t.dataset.f;
          U.$$('#fmtSeg button', b).forEach(function (x) { x.classList.toggle('on', x === t); });
          draw();
        });
        draw();
      }
    });
  }

  /** used by billing when an item is sold */
  function markSold(itemId, billId, date) {
    var it = Store.itemById(itemId);
    if (!it) return Promise.resolve();
    it.status = 'sold'; it.soldDate = date; it.billId = billId; it.updatedAt = U.stamp();
    return Store.saveItem(it);
  }
  function markUnsold(itemId) {
    var it = Store.itemById(itemId);
    if (!it) return Promise.resolve();
    it.status = 'in_stock'; delete it.soldDate; delete it.billId; it.updatedAt = U.stamp();
    return Store.saveItem(it);
  }

  return {
    title: 'Inventory', icon: '📦', render: render, edit: edit,
    markSold: markSold, markUnsold: markUnsold
  };
})();
