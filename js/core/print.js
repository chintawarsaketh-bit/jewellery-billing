/* ============================================================
   Everything that comes out of a printer:
     - A4 / A5 GST tax invoice (with item photos + shop logo)
     - 80 mm thermal slip
     - barcode tags: label-roll (butterfly) and A4 tiled sheet
     - order confirmation sheet (with reference photos)
   ============================================================ */
var Print = (function () {
  'use strict';

  var area = document.getElementById('printArea');
  var styleEl = null;

  /** swap the @page rule, drop the HTML in, print, then clean up */
  function run(html, bodyClass, pageCss) {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'pageRule';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent =
      '@page{' + (pageCss || 'size:A4 portrait;margin:0') + '}' +
      '@media print{*{-webkit-print-color-adjust:exact !important;print-color-adjust:exact !important}}';
    area.innerHTML = html;
    document.body.classList.add(bodyClass);

    var done = function () {
      document.body.classList.remove(bodyClass);
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    // give the browser a tick to lay out images before the dialog opens
    setTimeout(function () {
      window.print();
      setTimeout(done, 1500);   // Safari/iOS never fires afterprint
    }, 120);
  }

  function shop() { return Store.S.settings; }

  function logoImg(cls) {
    var s = shop();
    return s.logo ? '<img class="' + cls + '" src="' + s.logo + '" alt="">' : '';
  }

  function shopLines() {
    var s = shop(), out = [];
    if (s.address) out.push(U.esc(s.address));
    if (s.city) out.push(U.esc(s.city));
    var c = [];
    if (s.phone) c.push('Ph: ' + U.esc(s.phone));
    if (s.email) c.push(U.esc(s.email));
    if (c.length) out.push(c.join('  •  '));
    var t = [];
    if (s.gstin) t.push('GSTIN: ' + U.esc(s.gstin));
    if (s.pan) t.push('PAN: ' + U.esc(s.pan));
    if (t.length) out.push(t.join('  •  '));
    return out.join('<br>');
  }

  /* ================= A4 / A5 TAX INVOICE ================= */

  function invoiceA4(bill) {
    var s = shop();
    var t = Store.calcBill(bill);
    var showImg = s.showItemImages !== false && (bill.lines || []).some(function (l) { return l.image; });
    var anyStone = (bill.lines || []).some(function (l) {
      return l.stoneMode && l.stoneMode !== 'none' && l.showStone !== false && U.num(l.stoneWt) > 0;
    });
    // HUID replaces HSN on the item table. If not a single line carries one,
    // the whole column is dropped rather than printing an empty box.
    var anyHuid = (bill.lines || []).some(function (l) { return (l.huid || '').trim(); });
    var anyWastage = (bill.lines || []).some(function (l) { return U.num(l.wastage) > 0; });

    var head = '<tr>' +
      '<th style="width:7mm">#</th>' +
      (showImg ? '<th style="width:12mm"></th>' : '') +
      '<th>Description</th>' +
      (anyHuid ? '<th style="width:20mm">HUID</th>' : '') +
      '<th style="width:9mm">Pcs</th>' +
      '<th style="width:16mm">Gross<br>(g)</th>' +
      (anyStone ? '<th style="width:16mm">Stone<br>(g)</th>' : '') +
      '<th style="width:16mm">Net<br>(g)</th>' +
      (anyWastage ? '<th style="width:14mm">Wast.<br>%</th>' : '') +
      (anyWastage ? '<th style="width:16mm">Charged<br>(g)</th>' : '') +
      '<th style="width:19mm">Rate<br>₹/g</th>' +
      '<th style="width:21mm">Making</th>' +
      '<th style="width:24mm">Amount ₹</th>' +
      '</tr>';

    var rows = (bill.lines || []).map(function (L, i) {
      var c = L._c || Store.calcLine(L);
      var sub = [];
      if (L.code) sub.push(U.esc(L.code));
      if (L.purity && L.purity !== '—') sub.push(U.esc(L.purity));
      if (L.stoneMode !== 'none' && L.stoneDesc) sub.push(U.esc(L.stoneDesc));
      if (L.stoneMode === 'incl' && L.showStone !== false && c.stoneWt) {
        sub.push('stone ' + U.wt(c.stoneWt) + ' g included in gross');
      }
      if (L.stoneMode === 'excl' && c.stoneWt) {
        sub.push('stone ' + U.wt(c.stoneWt) + ' g deducted' + (c.stoneValue ? ', charged ₹' + U.money(c.stoneValue) : ''));
      }
      if (c.other) sub.push('other ₹' + U.money(c.other));

      var mk = c.makingMode === 'percent' ? U.money(c.makingRate, 2) + '%'
             : c.makingMode === 'fixed'   ? 'fixed'
             : '₹' + U.money(c.makingRate, 0) + '/g';

      return '<tr>' +
        '<td class="c">' + (i + 1) + '</td>' +
        (showImg ? '<td class="c">' + (L.image ? '<img class="it-img" src="' + L.image + '">' : '') + '</td>' : '') +
        '<td><b>' + U.esc(L.name || '') + '</b>' +
          (sub.length ? '<div class="it-sub">' + sub.join(' • ') + '</div>' : '') + '</td>' +
        (anyHuid ? '<td class="c mono" style="font-size:8pt">' + U.esc((L.huid || '').trim() || '—') + '</td>' : '') +
        '<td class="c">' + (U.num(L.qty, 1) || 1) + '</td>' +
        '<td class="n">' + U.wt3(c.grossWt) + '</td>' +
        (anyStone ? '<td class="n">' + (c.stoneWt && L.showStone !== false ? U.wt3(c.stoneWt) : '—') + '</td>' : '') +
        '<td class="n">' + U.wt3(c.netWt) + '</td>' +
        (anyWastage ? '<td class="n">' + (c.wastagePct ? c.wastagePct + '%' : '—') + '</td>' : '') +
        (anyWastage ? '<td class="n">' + U.wt3(c.chargeWt) + '</td>' : '') +
        '<td class="n">' + U.money(c.rate, 2) + '</td>' +
        '<td class="n">' + mk + '<br><span style="font-size:7.5pt">₹' + U.money(c.making) + '</span></td>' +
        '<td class="n"><b>' + U.money(c.total) + '</b></td>' +
        '</tr>';
    }).join('');

    // columns sitting to the left of the Net column
    var leadCols = 4 + (showImg ? 1 : 0) + (anyHuid ? 1 : 0) + (anyStone ? 1 : 0);
    var foots = '<tr>' +
      '<td class="c" colspan="' + leadCols + '" style="text-align:right"><b>Total</b></td>' +
      '<td class="n"><b>' + U.wt3(t.netWt) + '</b></td>' +
      (anyWastage ? '<td class="n"></td><td class="n"><b>' + U.wt3(t.chargeWt) + '</b></td>' : '') +
      '<td class="n"></td><td class="n"></td>' +
      '<td class="n"><b>' + U.money(t.subtotal) + '</b></td></tr>';

    var cust = bill.customer || {};
    var gstRows = '';
    if (bill.gstEnabled && bill.gstMode === 'cgst_sgst') {
      gstRows = '<div class="r"><span>CGST @ ' + U.num(bill.cgst) + '%</span><b>' + U.money(t.cgstAmt) + '</b></div>' +
                '<div class="r"><span>SGST @ ' + U.num(bill.sgst) + '%</span><b>' + U.money(t.sgstAmt) + '</b></div>';
    } else if (bill.gstEnabled && bill.gstMode === 'igst') {
      gstRows = '<div class="r"><span>IGST @ ' + U.num(bill.igst) + '%</span><b>' + U.money(t.igstAmt) + '</b></div>';
    }

    // HSN summary — still required on a GST tax invoice. HUID is a hallmarking
    // id, not a tax code, so the tax block uses the shop-wide HSN from Settings.
    // Blank that setting and this block disappears.
    var hsnMap = {};
    var shopHsn = (s.shopHsn || '').trim();
    if (shopHsn && bill.gstEnabled) {
      hsnMap[shopHsn] = { taxable: t.subtotal };
    }
    var hsnShare = t.subtotal ? (t.taxable / t.subtotal) : 1;
    var hsnRows = Object.keys(hsnMap).map(function (k) {
      var tv = U.r2(hsnMap[k].taxable * hsnShare);
      var cg = bill.gstEnabled && bill.gstMode === 'cgst_sgst' ? U.r2(tv * U.num(bill.cgst) / 100) : 0;
      var sg = bill.gstEnabled && bill.gstMode === 'cgst_sgst' ? U.r2(tv * U.num(bill.sgst) / 100) : 0;
      var ig = bill.gstEnabled && bill.gstMode === 'igst' ? U.r2(tv * U.num(bill.igst) / 100) : 0;
      return '<tr><td>' + U.esc(k) + '</td><td class="p-right">' + U.money(tv) + '</td>' +
             '<td class="p-right">' + U.money(cg) + '</td><td class="p-right">' + U.money(sg) + '</td>' +
             '<td class="p-right">' + U.money(ig) + '</td>' +
             '<td class="p-right">' + U.money(cg + sg + ig) + '</td></tr>';
    }).join('');

    return '<div class="inv">' +
      '<div class="inv-top">' + logoImg('inv-logo') +
        '<div class="inv-shop"><h1>' + U.esc(s.shopName) + '</h1>' +
        (s.tagline ? '<div class="p-muted">' + U.esc(s.tagline) + '</div>' : '') +
        '<div>' + shopLines() + '</div></div>' +
      '</div>' +
      '<div class="inv-title">' + (bill.gstEnabled ? 'Tax Invoice' : 'Invoice') + '</div>' +
      '<div class="inv-meta">' +
        '<div><b>Bill To</b>' + U.esc(cust.name || 'Cash Customer') +
          (cust.phone ? '<br>Ph: ' + U.esc(cust.phone) : '') +
          (cust.address ? '<br>' + U.esc(cust.address) : '') +
          (cust.gstin ? '<br>GSTIN: ' + U.esc(cust.gstin) : '') + '</div>' +
        '<div><b>Invoice No.</b>' + U.esc(bill.no) +
          '<br><b style="margin-top:4px">Date</b>' + U.dmy(bill.date) + (bill.time ? ' ' + U.esc(bill.time) : '') +
          (bill.payMode ? '<br><b style="margin-top:4px">Payment</b>' + U.esc(bill.payMode) : '') + '</div>' +
      '</div>' +
      '<table class="items"><thead>' + head + '</thead><tbody>' + rows + '</tbody><tfoot>' + foots + '</tfoot></table>' +
      '<div class="inv-bottom">' +
        '<div class="inv-left">' +
          (hsnRows ? '<table class="hsn"><thead><tr><th>HSN</th><th class="p-right">Taxable</th>' +
            '<th class="p-right">CGST</th><th class="p-right">SGST</th><th class="p-right">IGST</th>' +
            '<th class="p-right">Total Tax</th></tr></thead><tbody>' + hsnRows + '</tbody></table>' : '') +
          (s.bankDetails ? '<div style="margin-top:5px;white-space:pre-wrap">' + U.esc(s.bankDetails) + '</div>' : '') +
        '</div>' +
        '<div class="inv-tot">' +
          '<div class="r"><span>Gross Wt</span><b>' + U.wt3(t.grossWt) + ' g</b></div>' +
          (t.stoneWt ? '<div class="r"><span>Stone Wt</span><b>' + U.wt3(t.stoneWt) + ' g</b></div>' : '') +
          '<div class="r"><span>Net Wt</span><b>' + U.wt3(t.netWt) + ' g</b></div>' +
          '<div class="r"><span>Sub Total</span><b>' + U.money(t.subtotal) + '</b></div>' +
          (t.discount ? '<div class="r"><span>Discount</span><b>-' + U.money(t.discount) + '</b></div>' : '') +
          (t.otherCharge ? '<div class="r"><span>Other Charges</span><b>' + U.money(t.otherCharge) + '</b></div>' : '') +
          '<div class="r"><span>Taxable Value</span><b>' + U.money(t.taxable) + '</b></div>' +
          gstRows +
          (t.roundOff ? '<div class="r"><span>Round Off</span><b>' + (t.roundOff > 0 ? '+' : '') + U.money(t.roundOff) + '</b></div>' : '') +
          '<div class="g"><span>GRAND TOTAL</span><span>₹' + U.money(t.grandTotal) + '</span></div>' +
          (t.advance ? '<div class="r"><span>Advance</span><b>-' + U.money(t.advance) + '</b></div>' : '') +
          (t.paid ? '<div class="r"><span>Paid</span><b>-' + U.money(t.paid) + '</b></div>' : '') +
          ((t.advance || t.paid) ? '<div class="r"><span>Balance</span><b>' + U.money(t.balance) + '</b></div>' : '') +
        '</div>' +
      '</div>' +
      '<div class="words"><b>Amount in words:</b> ' + U.esc(U.inWords(t.grandTotal)) + '</div>' +
      (bill.notes ? '<div class="terms"><b>Note:</b> ' + U.esc(bill.notes) + '</div>' : '') +
      '<div class="terms"><b>Terms &amp; Conditions</b>\n' + U.esc(bill.terms || s.terms || '') +
        (s.gstNote ? '\n' + U.esc(s.gstNote) : '') + '</div>' +
      '<div class="sign"><div>Customer Signature</div><div>For ' + U.esc(s.shopName) + '</div></div>' +
      (s.footerNote ? '<div class="p-center p-muted" style="margin-top:8px;font-size:9pt">' + U.esc(s.footerNote) + '</div>' : '') +
      '</div>';
  }

  /* ================= 80 mm THERMAL SLIP ================= */

  function thermal(bill) {
    var s = shop();
    var t = Store.calcBill(bill);
    var cust = bill.customer || {};

    var rows = (bill.lines || []).map(function (L, i) {
      var c = L._c || Store.calcLine(L);
      var wtTxt = c.wastagePct
        ? U.wt(c.netWt) + 'g +' + c.wastagePct + '% = ' + U.wt(c.chargeWt) + 'g'
        : U.wt(c.netWt) + 'g';
      var dim = wtTxt + ' × ₹' + U.money(c.rate, 0) +
                ' + mk ' + (c.makingMode === 'per_gram' ? '₹' + U.money(c.makingRate, 0) + '/g' : '₹' + U.money(c.making, 0)) +
                ((L.huid || '').trim() ? '<br>HUID ' + U.esc(L.huid.trim()) : '');
      var stoneTxt = '';
      if (c.stoneWt && L.showStone !== false && L.stoneMode !== 'none') {
        stoneTxt = '<div class="s-dim">stone ' + U.wt(c.stoneWt) + 'g' +
                   (L.stoneMode === 'excl' ? ' (less)' : ' (incl)') +
                   (c.stoneValue ? ' ₹' + U.money(c.stoneValue, 0) : '') + '</div>';
      }
      return '<tr><td colspan="2"><div class="s-item">' + (i + 1) + '. ' + U.esc(L.name || '') + '</div>' +
             '<div class="s-dim">' + dim + '</div>' + stoneTxt + '</td></tr>' +
             '<tr><td class="s-dim">' + U.esc(L.code || '') + '</td>' +
             '<td class="n"><b>' + U.money(c.total) + '</b></td></tr>';
    }).join('');

    return '<div class="slip">' +
      (s.logo ? '<img class="s-logo" src="' + s.logo + '">' : '') +
      '<h1>' + U.esc(s.shopName) + '</h1>' +
      '<div class="s-sub">' +
        (s.address ? U.esc(s.address) + '<br>' : '') +
        (s.city ? U.esc(s.city) + '<br>' : '') +
        (s.phone ? 'Ph: ' + U.esc(s.phone) + '<br>' : '') +
        (s.gstin ? 'GSTIN: ' + U.esc(s.gstin) : '') +
      '</div>' +
      '<div class="hr"></div>' +
      '<div class="s-row"><span>' + U.esc(bill.no) + '</span><span>' + U.dmy(bill.date) + ' ' + U.esc(bill.time || '') + '</span></div>' +
      '<div class="s-row"><span>' + U.esc(cust.name || 'Cash Customer') + '</span><span>' + U.esc(cust.phone || '') + '</span></div>' +
      '<div class="hr"></div>' +
      '<table><thead><tr><th>Item</th><th style="text-align:right">₹</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="hr"></div>' +
      '<div class="s-row"><span>Net Wt</span><span>' + U.wt3(t.netWt) + ' g</span></div>' +
      '<div class="s-row"><span>Sub Total</span><span>' + U.money(t.subtotal) + '</span></div>' +
      (t.discount ? '<div class="s-row"><span>Discount</span><span>-' + U.money(t.discount) + '</span></div>' : '') +
      (t.otherCharge ? '<div class="s-row"><span>Other</span><span>' + U.money(t.otherCharge) + '</span></div>' : '') +
      (bill.gstEnabled && bill.gstMode === 'cgst_sgst'
        ? '<div class="s-row"><span>CGST ' + U.num(bill.cgst) + '%</span><span>' + U.money(t.cgstAmt) + '</span></div>' +
          '<div class="s-row"><span>SGST ' + U.num(bill.sgst) + '%</span><span>' + U.money(t.sgstAmt) + '</span></div>' : '') +
      (bill.gstEnabled && bill.gstMode === 'igst'
        ? '<div class="s-row"><span>IGST ' + U.num(bill.igst) + '%</span><span>' + U.money(t.igstAmt) + '</span></div>' : '') +
      (t.roundOff ? '<div class="s-row"><span>Round Off</span><span>' + (t.roundOff > 0 ? '+' : '') + U.money(t.roundOff) + '</span></div>' : '') +
      '<div class="hr"></div>' +
      '<div class="s-grand"><span>TOTAL</span><span>₹' + U.money(t.grandTotal) + '</span></div>' +
      ((t.advance || t.paid) ? '<div class="s-row"><span>Balance</span><span>' + U.money(t.balance) + '</span></div>' : '') +
      '<div class="s-dim" style="margin-top:3px">' + U.esc(U.inWords(t.grandTotal)) + '</div>' +
      '<div class="hr"></div>' +
      '<div class="s-foot">' + U.esc(bill.terms || s.terms || '') + '\n' + U.esc(s.footerNote || '') + '</div>' +
      '<div class="p-center" style="margin-top:4px">' +
        Code128.svg(bill.no, { height: 26, quiet: 8 }) +
        '<div style="font-family:Consolas,monospace;font-size:7pt">' + U.esc(bill.no) + '</div>' +
      '</div>' +
      '</div>';
  }

  /* ================= BARCODE TAGS ================= */

  function tagLine(item) {
    var cat = Store.catById(item.categoryId) || {};
    var gross = U.num(item.grossWt);
    var stone = item.stoneMode && item.stoneMode !== 'none' ? U.num(item.stoneWt) : 0;
    var net = item.stoneMode === 'excl' ? U.r3(gross - stone) : U.r3(gross);
    return {
      cat: cat, gross: gross, stone: stone, net: net,
      purity: (cat.short || cat.purity || ''),
      wtTxt: 'G ' + U.wt3(gross) + (stone ? '  S ' + U.wt3(stone) : '') + '  N ' + U.wt3(net)
    };
  }

  /** butterfly / dumbbell tag for a label-roll printer (76 mm x 13 mm) */
  function tagLabelHtml(item) {
    var d = tagLine(item);
    var s = shop();
    return '<div class="tag-lbl">' +
      '<div class="wing bc">' + Code128.svg(item.code, { height: 30, quiet: 6 }) +
        '<div class="code">' + U.esc(item.code) + '</div></div>' +
      '<div class="neck"></div>' +
      '<div class="wing"><div class="dt">' +
        (item.image ? '<img src="' + item.image + '">' : '') +
        '<div class="txt">' +
          '<div class="t1">' + U.esc(item.name || d.cat.name || '') + '</div>' +
          '<div class="t2">' + U.esc(d.wtTxt) + '</div>' +
          '<div class="t3">' + U.esc(d.purity) + (s.tagShopShort ? ' • ' + U.esc(s.tagShopShort) : '') + '</div>' +
        '</div>' +
      '</div></div>' +
      '</div>';
  }

  /** bigger card tag, tiled onto an A4 sheet and cut by hand */
  function tagCardHtml(item) {
    var d = tagLine(item);
    var s = shop();
    return '<div class="tag-card">' +
      '<div class="tc-top">' +
        (item.image ? '<img src="' + item.image + '">' : '') +
        '<div style="flex:1;min-width:0">' +
          '<div class="tc-nm">' + U.esc(item.name || d.cat.name || '') + '</div>' +
          '<div class="tc-sh">' + U.esc(s.tagShopShort || s.shopName || '') + ' • ' + U.esc(d.purity) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="tc-w">G ' + U.wt3(d.gross) + ' g' +
        (d.stone ? ' &nbsp; S ' + U.wt3(d.stone) + ' g' : '') +
        ' &nbsp; <b>N ' + U.wt3(d.net) + ' g</b></div>' +
      '<div class="tc-bc">' + Code128.svg(item.code, { height: 30, quiet: 6 }) +
        '<div class="code">' + U.esc(item.code) + '</div></div>' +
      '</div>';
  }

  /**
   * Print tags for a list of items.
   * format 'label' -> one tag per page on a 76x13 mm roll
   * format 'sheet' -> tiled on A4, cut lines shown
   */
  function tags(items, format, copies) {
    if (!items || !items.length) { UI.toast('No items selected', 'bad'); return; }
    copies = Math.max(1, copies || 1);
    var expanded = [];
    items.forEach(function (it) { for (var i = 0; i < copies; i++) expanded.push(it); });

    if (format === 'label') {
      var html = expanded.map(function (it, i) {
        return '<div' + (i < expanded.length - 1 ? ' class="pagebreak"' : '') + '>' + tagLabelHtml(it) + '</div>';
      }).join('');
      run(html, 'pp-taglabel', 'size:76mm 13mm;margin:0');
    } else {
      var cells = expanded.map(tagCardHtml).join('');
      run('<div class="tagsheet">' + cells + '</div>', 'pp-tagsheet', 'size:A4 portrait;margin:0');
      document.body.classList.add('pp-tags-cut');
      setTimeout(function () { document.body.classList.remove('pp-tags-cut'); }, 2000);
    }
  }

  /* ================= ORDER SHEET ================= */

  function orderSheet(order) {
    var s = shop();
    var tot = Orders.totals(order);
    var rows = (order.items || []).map(function (it, i) {
      var cat = Store.catById(it.categoryId) || {};
      var sub = [];
      if (cat.name) sub.push(U.esc(cat.name));
      if (it.stoneMode && it.stoneMode !== 'none') {
        sub.push('stone ' + U.wt(it.stoneWt) + ' g ' + (it.stoneMode === 'excl' ? 'excluded' : 'included'));
      }
      if (it.size) sub.push('size ' + U.esc(it.size));
      if (it.notes) sub.push(U.esc(it.notes));
      var c = Store.calcLine(it);
      return '<tr><td class="c">' + (i + 1) + '</td>' +
        '<td><b>' + U.esc(it.name || '') + '</b>' + (sub.length ? '<div class="it-sub">' + sub.join(' • ') + '</div>' : '') + '</td>' +
        '<td class="c">' + (U.num(it.qty, 1) || 1) + '</td>' +
        '<td class="n">' + U.wt3(c.grossWt) + '</td>' +
        '<td class="n">' + U.money(c.rate, 2) + '</td>' +
        '<td class="n">' + U.money(c.making) + '</td>' +
        '<td class="n"><b>' + U.money(c.total) + '</b></td></tr>';
    }).join('');

    var imgs = (order.refImages || []).map(function (src) {
      return '<img src="' + src + '" style="width:44mm;height:44mm;object-fit:cover;border:1px solid #999;margin:0 3mm 3mm 0">';
    }).join('');

    var cust = order.customer || {};
    return '<div class="inv">' +
      '<div class="inv-top">' + logoImg('inv-logo') +
        '<div class="inv-shop"><h1>' + U.esc(s.shopName) + '</h1>' +
        '<div>' + shopLines() + '</div></div></div>' +
      '<div class="inv-title">Order Confirmation</div>' +
      '<div class="inv-meta">' +
        '<div><b>Customer</b>' + U.esc(cust.name || '') +
          (cust.phone ? '<br>Ph: ' + U.esc(cust.phone) : '') +
          (cust.address ? '<br>' + U.esc(cust.address) : '') + '</div>' +
        '<div><b>Order No.</b>' + U.esc(order.no) +
          '<br><b style="margin-top:4px">Order Date</b>' + U.dmy(order.date) +
          '<br><b style="margin-top:4px">Delivery Date</b>' + (order.dueDate ? U.dmy(order.dueDate) : '—') +
          '<br><b style="margin-top:4px">Status</b>' + U.esc((order.status || '').replace(/_/g, ' ')) + '</div>' +
      '</div>' +
      '<table class="items"><thead><tr><th style="width:7mm">#</th><th>Description</th>' +
        '<th style="width:9mm">Pcs</th><th style="width:18mm">Est. Wt (g)</th>' +
        '<th style="width:20mm">Rate ₹/g</th><th style="width:20mm">Making ₹</th>' +
        '<th style="width:24mm">Estimate ₹</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="inv-bottom"><div class="inv-left">' +
        (imgs ? '<div style="font-size:9pt;font-weight:700;margin-bottom:2mm">Reference Images</div>' + imgs : '') +
        (order.notes ? '<div style="margin-top:3mm;white-space:pre-wrap;font-size:9pt"><b>Notes:</b> ' + U.esc(order.notes) + '</div>' : '') +
      '</div>' +
      '<div class="inv-tot">' +
        '<div class="r"><span>Estimated Wt</span><b>' + U.wt3(tot.grossWt) + ' g</b></div>' +
        '<div class="r"><span>Estimate</span><b>' + U.money(tot.subtotal) + '</b></div>' +
        (tot.gstTotal ? '<div class="r"><span>GST</span><b>' + U.money(tot.gstTotal) + '</b></div>' : '') +
        (tot.roundOff ? '<div class="r"><span>Round Off</span><b>' + (tot.roundOff > 0 ? '+' : '') + U.money(tot.roundOff) + '</b></div>' : '') +
        '<div class="g"><span>TOTAL</span><span>₹' + U.money(tot.grandTotal) + '</span></div>' +
        '<div class="r"><span>Advance Paid</span><b>-' + U.money(tot.advance) + '</b></div>' +
        '<div class="r"><span>Balance</span><b>' + U.money(tot.balance) + '</b></div>' +
      '</div></div>' +
      '<div class="terms"><b>Note</b>\nThis is an estimate only. The final amount is calculated on the actual weight and the metal rate ruling on the day of delivery. Advance paid is adjusted against the final bill.</div>' +
      '<div class="sign"><div>Customer Signature</div><div>For ' + U.esc(s.shopName) + '</div></div>' +
      '</div>';
  }

  /* ================= public print actions ================= */

  function printBill(bill, format) {
    format = format || shop().billFormat || 'a4';
    if (format === 'thermal') run(thermal(bill), 'pp-thermal', 'size:80mm auto;margin:0');
    else run(invoiceA4(bill), 'pp-a4', 'size:A4 portrait;margin:0');
  }
  function printOrder(order) {
    run(orderSheet(order), 'pp-a4', 'size:A4 portrait;margin:0');
  }
  function preview(html) { return html; }

  return {
    printBill: printBill, printOrder: printOrder, tags: tags,
    invoiceA4: invoiceA4, thermal: thermal, orderSheet: orderSheet,
    tagLabelHtml: tagLabelHtml, tagCardHtml: tagCardHtml,
    run: run, preview: preview
  };
})();
