/* ============================================================
   Domain model + calculation engine.

   THE PRICING RULE (the whole shop runs on this):
       amount = weight x (metal rate/gram + making charge/gram)
   e.g. gold @ 14350, making 200, weight 2 g
        -> 2 x (14350 + 200) = 29,100
   Rate and making charge are ALWAYS entered by hand and can be
   overridden on any single line at the counter.
   ============================================================ */
var Store = (function () {
  'use strict';

  var S = {
    settings: null,
    categories: [],
    rates: [],
    items: [],
    bills: [],
    purchases: [],
    orders: [],
    counters: {}
  };

  /* ---------------- defaults ---------------- */

  var DEFAULT_TERMS =
    '1. Goods once sold will not be taken back, only exchanged as per shop policy.\n' +
    '2. Exchange / buy-back is valued at the prevailing rate on the day of exchange, less applicable deductions.\n' +
    '3. Making charges, wastage and stone value are not refundable.\n' +
    '4. Please retain this bill — it is required for any exchange, repair or buy-back.\n' +
    '5. Subject to local jurisdiction.';

  function defaultSettings() {
    return {
      id: 'settings',
      shopName: 'Shri Jewellers',
      tagline: 'Gold • Silver • Ornaments',
      address: '',
      city: '',
      phone: '',
      email: '',
      gstin: '',
      pan: '',
      logo: '',
      // numbering
      billPrefix: 'INV',
      orderPrefix: 'ORD',
      itemPrefix: 'JW',
      purchasePrefix: 'PUR',
      finYear: '',
      // GST — every value typed in by hand
      gstEnabled: true,
      gstMode: 'cgst_sgst',       // 'cgst_sgst' | 'igst' | 'none'
      cgst: 1.5,
      sgst: 1.5,
      igst: 3,
      shopHsn: '7113',            // one HSN for the tax summary block; items carry a HUID instead
      gstNote: 'GST as applicable is charged on the taxable value shown above.',
      // making-charge defaults (all editable, all overridable per line)
      goldMaking: 200,            // ₹ per gram
      silverMaking: 4,            // ₹ per gram
      khamgaonMaking: 80,         // ₹ per gram — pure Khamgaon quality silver
      // wastage
      // true  -> making is charged on the ORIGINAL net weight
      // false -> making is charged on the wastage-inflated weight (shop default,
      //          matching  weight+wastage% x (rate + making) )
      makingOnNetWeight: false,
      // when the 24K rate is entered, every other gold purity is filled in
      // from its own "% of 24K" (see category.pctOf24k)
      autoDeriveGoldRates: true,
      // bill
      terms: DEFAULT_TERMS,
      bankDetails: '',
      footerNote: 'Thank you for your visit!',
      billFormat: 'a4',           // 'a4' | 'thermal'
      showItemImages: true,
      tagShopShort: '',
      tagFormat: 'label'          // 'label' | 'sheet'
    };
  }

  /**
   * pctOf24k drives the auto-fill: enter the 24K rate on the Rates screen and
   * every other gold purity is worked out from its own percentage.
   * 22K defaults to 92% — the shop's "8% less than 24K" rule, NOT the
   * 91.6% purity ratio. Every figure here is editable in Settings.
   */
  function defaultCategories() {
    var g = [
      // name,       purity, short, % of 24K
      ['Gold 24K', '999', '24K', 100],
      ['Gold 23K', '958', '23K', 95.8],
      ['Gold 22K', '916', '22K', 92],
      ['Gold 21K', '875', '21K', 87.5],
      ['Gold 20K', '833', '20K', 83.3],
      ['Gold 18K', '750', '18K', 75],
      ['Gold 14K', '585', '14K', 58.5],
      ['Gold 9K',  '375', '9K',  37.5]
    ];
    var s = [
      ['Silver 999 Fine',        '999', 'FINE'],
      ['Silver Khamgaon Pure',   '999', 'KHAM'],
      ['Silver 925 Sterling',    '925', '925'],
      ['Silver Ornaments',       '—',   'ORN'],
      ['Silver Payal / Anklet',  '—',   'PYL'],
      ['Silver Articles / Utensils', '—', 'ART']
    ];
    var out = [], n = 0;
    g.forEach(function (r) {
      var pure24 = r[1] === '999';
      out.push({
        id: 'cat_g_' + r[1] + '_' + (n++), metal: 'gold', name: r[0], purity: r[1],
        short: r[2], making: 200, makingMode: 'per_gram',
        pctOf24k: r[3],
        base24k: pure24,             // this is the category whose rate is typed in
        allowWastage: !pure24,       // no wastage on pure 24K
        wastage: 0,                  // default % for new lines in this category
        active: true, sort: out.length
      });
    });
    s.forEach(function (r) {
      var kham = /Khamgaon/i.test(r[0]);
      out.push({
        id: 'cat_s_' + r[2].toLowerCase() + '_' + (n++), metal: 'silver', name: r[0], purity: r[1],
        short: r[2], making: kham ? 80 : 4, makingMode: 'per_gram',
        allowWastage: true, wastage: 0,
        active: true, sort: out.length, khamgaon: kham
      });
    });
    return out;
  }

  /* ---------------- load / seed ---------------- */

  function load() {
    return DB.open().then(function () {
      return Promise.all([
        DB.getAll('meta'), DB.getAll('categories'), DB.getAll('rates'), DB.getAll('items'),
        DB.getAll('bills'), DB.getAll('purchases'), DB.getAll('orders'), DB.getAll('counters')
      ]);
    }).then(function (r) {
      S.settings = r[0].filter(function (x) { return x.id === 'settings'; })[0] || null;
      S.categories = r[1];
      S.rates = r[2];
      S.items = r[3];
      S.bills = r[4];
      S.purchases = r[5];
      S.orders = r[6];
      r[7].forEach(function (c) { S.counters[c.id] = c.value; });

      var seeds = [];
      if (!S.settings) {
        S.settings = defaultSettings();
        seeds.push(DB.put('meta', S.settings));
      } else {
        // fill in any key added by a later version of the app
        var d = defaultSettings(), changed = false;
        Object.keys(d).forEach(function (k) {
          if (S.settings[k] === undefined) { S.settings[k] = d[k]; changed = true; }
        });
        if (changed) seeds.push(DB.put('meta', S.settings));
      }
      if (!S.categories.length) {
        S.categories = defaultCategories();
        seeds.push(DB.putMany('categories', S.categories));
      } else {
        // upgrade categories saved by an older version of the app
        var d = defaultCategories();
        var byPurity = {};
        d.forEach(function (x) { byPurity[x.metal + '|' + x.purity] = x; });
        var changed = [];
        S.categories.forEach(function (c) {
          var ref = byPurity[c.metal + '|' + c.purity];
          var touched = false;
          if (c.pctOf24k === undefined && c.metal === 'gold') {
            c.pctOf24k = ref ? ref.pctOf24k : 100; touched = true;
          }
          if (c.base24k === undefined) {
            c.base24k = (c.metal === 'gold' && c.purity === '999'); touched = true;
          }
          if (c.allowWastage === undefined) {
            c.allowWastage = !(c.metal === 'gold' && c.purity === '999'); touched = true;
          }
          if (c.wastage === undefined) { c.wastage = 0; touched = true; }
          if (c.hsn !== undefined) { delete c.hsn; touched = true; }   // replaced by per-item HUID
          if (touched) changed.push(c);
        });
        if (changed.length) seeds.push(DB.putMany('categories', changed));
      }
      return Promise.all(seeds);
    });
  }

  /* ---------------- counters / codes ---------------- */

  function nextCounter(name) {
    var v = (S.counters[name] || 0) + 1;
    S.counters[name] = v;
    DB.put('counters', { id: name, value: v });
    return v;
  }
  function peekCounter(name) { return (S.counters[name] || 0) + 1; }

  function nextBillNo()  { return (S.settings.billPrefix || 'INV') + U.pad(nextCounter('bill'), 4); }
  function nextOrderNo() { return (S.settings.orderPrefix || 'ORD') + U.pad(nextCounter('order'), 4); }
  function nextPurchaseNo() { return (S.settings.purchasePrefix || 'PUR') + U.pad(nextCounter('purchase'), 4); }

  /** unique stock code — also the barcode value printed on the tag */
  function nextItemCode() {
    var p = S.settings.itemPrefix || 'JW';
    var code;
    do { code = p + U.pad(nextCounter('item'), 5); } while (findItemByCode(code));
    return code;
  }

  function findItemByCode(code) {
    if (!code) return null;
    var c = String(code).trim().toUpperCase();
    for (var i = 0; i < S.items.length; i++) {
      if (String(S.items[i].code).toUpperCase() === c) return S.items[i];
    }
    return null;
  }
  function itemById(id) {
    for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i];
    return null;
  }
  function catById(id) {
    for (var i = 0; i < S.categories.length; i++) if (S.categories[i].id === id) return S.categories[i];
    return null;
  }
  function activeCats(metal) {
    return S.categories.filter(function (c) {
      return c.active !== false && (!metal || c.metal === metal);
    }).sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
  }

  /* ---------------- rates ---------------- */

  function rateKey(catId, date) { return catId + '|' + date; }

  /** set today's (or any day's) rate for one category */
  function setRate(catId, date, rate) {
    var rec = { id: rateKey(catId, date), categoryId: catId, date: date, rate: U.r2(rate), at: U.stamp() };
    var i = S.rates.findIndex(function (r) { return r.id === rec.id; });
    if (i >= 0) S.rates[i] = rec; else S.rates.push(rec);
    return DB.put('rates', rec);
  }

  /** the gold category whose rate is typed in by hand (24K) */
  function base24kCat() {
    var cats = activeCats('gold');
    return cats.filter(function (c) { return c.base24k; })[0]
        || cats.filter(function (c) { return c.purity === '999'; })[0]
        || null;
  }

  /**
   * Enter the 24K rate and fill in every other gold purity from its own
   * "% of 24K". 22K ships at 92% — the shop's "8% less than 24K" rule.
   * Returns the list of {cat, rate} it worked out, so the screen can show them.
   */
  function deriveGoldRates(rate24k) {
    var base = base24kCat();
    if (!base || !rate24k) return [];
    return activeCats('gold').map(function (c) {
      var pct = c.pctOf24k != null ? U.num(c.pctOf24k) : (c.id === base.id ? 100 : 0);
      if (!pct) return null;
      return { cat: c, rate: U.r2(U.num(rate24k) * pct / 100), pct: pct, isBase: c.id === base.id };
    }).filter(Boolean);
  }

  /** write those derived rates for a date */
  function applyGoldRatesFrom24k(date, rate24k) {
    var list = deriveGoldRates(rate24k);
    return Promise.all(list.map(function (r) { return setRate(r.cat.id, date, r.rate); }))
      .then(function () { return list; });
  }

  /** the rate in force on `date` = latest entry on or before that day */
  function rateOn(catId, date) {
    date = date || U.today();
    var best = null;
    for (var i = 0; i < S.rates.length; i++) {
      var r = S.rates[i];
      if (r.categoryId !== catId || r.date > date) continue;
      if (!best || r.date > best.date) best = r;
    }
    return best ? best.rate : 0;
  }
  function rateRecordOn(catId, date) {
    date = date || U.today();
    var best = null;
    for (var i = 0; i < S.rates.length; i++) {
      var r = S.rates[i];
      if (r.categoryId !== catId || r.date > date) continue;
      if (!best || r.date > best.date) best = r;
    }
    return best;
  }
  /** the rate that was in force before the current one — powers the up/down arrow */
  function prevRate(catId, date) {
    var cur = rateRecordOn(catId, date);
    if (!cur) return null;
    var best = null;
    for (var i = 0; i < S.rates.length; i++) {
      var r = S.rates[i];
      if (r.categoryId !== catId || r.date >= cur.date) continue;
      if (!best || r.date > best.date) best = r;
    }
    return best ? best.rate : null;
  }
  function ratesForDate(date) {
    return activeCats().map(function (c) {
      var cur = rateOn(c.id, date), prev = prevRate(c.id, date);
      return {
        cat: c, rate: cur, prev: prev,
        diff: (prev == null || !cur) ? null : U.r2(cur - prev),
        stale: !!(rateRecordOn(c.id, date) && rateRecordOn(c.id, date).date !== date)
      };
    });
  }
  /** headline rate for the sidebar: 22K gold and fine silver */
  function headline(date) {
    var cats = activeCats();
    var gold = cats.filter(function (c) { return c.metal === 'gold' && c.purity === '916'; })[0]
            || cats.filter(function (c) { return c.metal === 'gold'; })[0];
    var silv = cats.filter(function (c) { return c.metal === 'silver' && !c.khamgaon; })[0]
            || cats.filter(function (c) { return c.metal === 'silver'; })[0];
    return {
      gold: gold ? { cat: gold, rate: rateOn(gold.id, date), diff: diffOf(gold.id, date) } : null,
      silver: silv ? { cat: silv, rate: rateOn(silv.id, date), diff: diffOf(silv.id, date) } : null
    };
  }
  function diffOf(catId, date) {
    var cur = rateOn(catId, date), p = prevRate(catId, date);
    return (p == null || !cur) ? null : U.r2(cur - p);
  }

  /* ---------------- CALCULATION ENGINE ---------------- */

  /**
   * Price one bill / order line.
   *
   * Weights on a line are TOTALS for that line (not per piece) — that is how
   * a jeweller writes them. `qty` is the piece count and is used for stock.
   *
   * stoneMode:
   *   'none' — no stone at all; nothing about stones appears anywhere.
   *   'incl' — stone weight is part of the gross weight. Metal is charged on
   *            the FULL gross weight, and the stone weight is printed as a
   *            separate line on the bill for the customer's information.
   *   'excl' — stone weight is deducted; metal is charged on net weight only,
   *            and the stone is billed separately at its own value. Printing
   *            the stone weight is optional here.
   */
  function calcLine(L) {
    var gross  = U.num(L.grossWt);
    var stone  = L.stoneMode && L.stoneMode !== 'none' ? U.num(L.stoneWt) : 0;
    var net    = L.stoneMode === 'excl' ? U.r3(Math.max(0, gross - stone)) : U.r3(gross);

    // WASTAGE — a percentage added to the weight before pricing.
    //   2 g + 10% wastage  ->  2.2 g chargeable
    //   amount            =  2.2 x (rate + making)
    // Not offered on pure 24K gold.
    var wastagePct = U.num(L.wastage);
    var wastageWt  = U.r3(net * wastagePct / 100);
    var chargeWt   = U.r3(net + wastageWt);          // weight the metal is charged on

    var rate = U.num(L.rate);
    var metalValue = U.r2(chargeWt * rate);

    // making sits on the wastage-inflated weight by default; the shop can
    // switch it to the plain net weight in Settings
    var makingWt = (S.settings && S.settings.makingOnNetWeight) ? net : chargeWt;

    var mMode = L.makingMode || 'per_gram';
    var mRate = U.num(L.makingRate);
    var making;
    if (mMode === 'percent')    making = U.r2(metalValue * mRate / 100);
    else if (mMode === 'fixed') making = U.r2(mRate);
    else                        making = U.r2(makingWt * mRate);    // ₹/gram — the shop default

    // stone value: auto from stone rate when excluded, but always overridable
    var stoneValue = 0;
    if (L.stoneMode === 'excl' || L.stoneMode === 'incl') {
      stoneValue = L.stoneValue !== '' && L.stoneValue != null
        ? U.r2(L.stoneValue)
        : U.r2(stone * U.num(L.stoneRate));
    }

    var other = U.num(L.otherCharge);
    var total = U.r2(metalValue + making + stoneValue + other);

    return {
      grossWt: U.r3(gross), stoneWt: U.r3(stone), netWt: net,
      wastagePct: wastagePct, wastageWt: wastageWt, chargeWt: chargeWt,
      rate: rate, metalValue: metalValue,
      makingMode: mMode, makingRate: mRate, makingWt: makingWt, making: making,
      stoneValue: stoneValue, other: other,
      total: total,
      /** effective ₹/gram — the "14350 + 200 = 14550" figure */
      perGram: chargeWt ? U.r2(total / chargeWt) : 0
    };
  }

  /**
   * Total a whole bill.
   * bill = {lines[], discountMode, discount, otherCharge, gstEnabled, gstMode, cgst, sgst, igst}
   * Grand total is rounded to the nearest ₹0.50 and the difference is
   * reported as `roundOff` so the bill still balances.
   */
  function calcBill(B) {
    var subtotal = 0, grossWt = 0, netWt = 0, stoneWt = 0, pieces = 0;
    var wastageWt = 0, chargeWt = 0;
    (B.lines || []).forEach(function (L) {
      var c = calcLine(L);
      L._c = c;
      subtotal += c.total;
      grossWt += c.grossWt; netWt += c.netWt; stoneWt += c.stoneWt;
      wastageWt += c.wastageWt; chargeWt += c.chargeWt;
      pieces += U.num(L.qty, 1);
    });
    subtotal = U.r2(subtotal);

    var disc = B.discountMode === 'percent'
      ? U.r2(subtotal * U.num(B.discount) / 100)
      : U.r2(U.num(B.discount));
    if (disc > subtotal) disc = subtotal;

    var billOther = U.num(B.otherCharge);
    var taxable = U.r2(subtotal - disc + billOther);

    var cg = 0, sg = 0, ig = 0;
    if (B.gstEnabled) {
      if (B.gstMode === 'igst') {
        ig = U.r2(taxable * U.num(B.igst) / 100);
      } else if (B.gstMode === 'cgst_sgst') {
        cg = U.r2(taxable * U.num(B.cgst) / 100);
        sg = U.r2(taxable * U.num(B.sgst) / 100);
      }
    }
    var gstTotal = U.r2(cg + sg + ig);
    var beforeRound = U.r2(taxable + gstTotal);
    var grand = U.round50(beforeRound);                 // <- nearest ₹0.50
    var roundOff = U.r2(grand - beforeRound);

    var advance = U.num(B.advance);
    var paid = U.num(B.paid);

    return {
      subtotal: subtotal, discount: disc, otherCharge: billOther, taxable: taxable,
      cgstAmt: cg, sgstAmt: sg, igstAmt: ig, gstTotal: gstTotal,
      beforeRound: beforeRound, roundOff: roundOff, grandTotal: grand,
      advance: advance, paid: paid,
      balance: U.r2(grand - advance - paid),
      grossWt: U.r3(grossWt), netWt: U.r3(netWt), stoneWt: U.r3(stoneWt),
      wastageWt: U.r3(wastageWt), chargeWt: U.r3(chargeWt), pieces: pieces
    };
  }

  /** build a fresh bill line from a stock item */
  function lineFromItem(item, date) {
    var cat = catById(item.categoryId) || {};
    return {
      itemId: item.id,
      code: item.code,
      name: item.name || cat.name || 'Item',
      categoryId: item.categoryId,
      metal: cat.metal || item.metal,
      purity: cat.purity || item.purity || '',
      huid: item.huid || '',                     // blank = never printed on the bill
      qty: U.num(item.qty, 1) || 1,
      grossWt: U.num(item.grossWt),
      stoneMode: item.stoneMode || 'none',
      stoneWt: U.num(item.stoneWt),
      stoneDesc: item.stoneDesc || '',
      stonePcs: U.num(item.stonePcs),
      // carry the stone PRICE across, not just its weight
      stoneRate: item.stoneRate != null && item.stoneRate !== '' ? U.num(item.stoneRate) : '',
      stoneValue: item.stoneValue != null && item.stoneValue !== '' ? U.num(item.stoneValue) : '',
      showStone: item.stoneMode === 'incl',      // included -> print it; excluded -> optional
      wastage: item.wastage != null && item.wastage !== '' ? U.num(item.wastage) : U.num(cat.wastage),
      rate: rateOn(item.categoryId, date) || 0,
      makingMode: item.makingMode || cat.makingMode || 'per_gram',
      makingRate: item.makingRate != null && item.makingRate !== '' ? U.num(item.makingRate) : U.num(cat.making),
      otherCharge: 0,
      image: item.image || ''
    };
  }

  /** a blank manual line for a chosen category */
  function blankLine(catId, date) {
    var cat = catById(catId) || activeCats()[0] || {};
    return {
      itemId: '', code: '', name: cat.name || '',
      categoryId: cat.id, metal: cat.metal, purity: cat.purity || '',
      huid: '', qty: 1,
      grossWt: '', stoneMode: 'none', stoneWt: '', stoneDesc: '', stonePcs: '',
      stoneRate: '', stoneValue: '', showStone: false,
      wastage: U.num(cat.wastage),
      rate: rateOn(cat.id, date) || 0,
      makingMode: cat.makingMode || 'per_gram',
      makingRate: U.num(cat.making),
      otherCharge: 0, image: ''
    };
  }

  /* ---------------- persistence helpers ---------------- */

  function upsert(list, storeName, obj) {
    var i = list.findIndex(function (x) { return x.id === obj.id; });
    if (i >= 0) list[i] = obj; else list.push(obj);
    return DB.put(storeName, obj);
  }
  function remove(list, storeName, id) {
    var i = list.findIndex(function (x) { return x.id === id; });
    if (i >= 0) list.splice(i, 1);
    return DB.del(storeName, id);
  }

  var saveSettings  = function () { return DB.put('meta', S.settings); };
  var saveCategory  = function (c) { return upsert(S.categories, 'categories', c); };
  var saveItem      = function (o) { return upsert(S.items, 'items', o); };
  var saveBill      = function (o) { return upsert(S.bills, 'bills', o); };
  var savePurchase  = function (o) { return upsert(S.purchases, 'purchases', o); };
  var saveOrder     = function (o) { return upsert(S.orders, 'orders', o); };
  var delItem       = function (id) { return remove(S.items, 'items', id); };
  var delBill       = function (id) { return remove(S.bills, 'bills', id); };
  var delPurchase   = function (id) { return remove(S.purchases, 'purchases', id); };
  var delOrder      = function (id) { return remove(S.orders, 'orders', id); };
  var delCategory   = function (id) { return remove(S.categories, 'categories', id); };

  /* ---------------- stock ---------------- */

  /** items physically in the shop at the END of `date` */
  function stockAsOf(date) {
    return S.items.filter(function (it) {
      var made = (it.stockDate || String(it.createdAt || '').slice(0, 10));
      if (!made || made > date) return false;
      if (it.status === 'sold' && it.soldDate && it.soldDate <= date) return false;
      if (it.status === 'sold' && !it.soldDate) return false;
      if (it.status === 'returned_supplier') return false;
      return true;
    });
  }
  function inStock() {
    return S.items.filter(function (it) { return it.status !== 'sold' && it.status !== 'returned_supplier'; });
  }

  function sumWt(list) {
    var g = 0, n = 0, q = 0, v = 0;
    list.forEach(function (it) {
      var gross = U.num(it.grossWt);
      var st = it.stoneMode && it.stoneMode !== 'none' ? U.num(it.stoneWt) : 0;
      g += gross;
      n += it.stoneMode === 'excl' ? Math.max(0, gross - st) : gross;
      q += U.num(it.qty, 1);
      v += U.num(it.purchaseValue);
    });
    return { gross: U.r3(g), net: U.r3(n), qty: q, value: U.r2(v) };
  }

  function billsOn(from, to) {
    to = to || from;
    return S.bills.filter(function (b) { return b.date >= from && b.date <= to && b.status !== 'cancelled'; });
  }
  function purchasesOn(from, to) {
    to = to || from;
    return S.purchases.filter(function (p) { return p.date >= from && p.date <= to; });
  }

  return {
    S: S,
    load: load,
    DEFAULT_TERMS: DEFAULT_TERMS,
    defaultCategories: defaultCategories,
    defaultSettings: defaultSettings,
    // lookups
    catById: catById, activeCats: activeCats, itemById: itemById, findItemByCode: findItemByCode,
    // numbering
    nextBillNo: nextBillNo, nextOrderNo: nextOrderNo, nextItemCode: nextItemCode,
    nextPurchaseNo: nextPurchaseNo, peekCounter: peekCounter, nextCounter: nextCounter,
    // rates
    setRate: setRate, rateOn: rateOn, prevRate: prevRate, ratesForDate: ratesForDate,
    rateRecordOn: rateRecordOn, headline: headline, diffOf: diffOf,
    base24kCat: base24kCat, deriveGoldRates: deriveGoldRates, applyGoldRatesFrom24k: applyGoldRatesFrom24k,
    // calc
    calcLine: calcLine, calcBill: calcBill, lineFromItem: lineFromItem, blankLine: blankLine,
    // save
    saveSettings: saveSettings, saveCategory: saveCategory, saveItem: saveItem, saveBill: saveBill,
    savePurchase: savePurchase, saveOrder: saveOrder,
    delItem: delItem, delBill: delBill, delPurchase: delPurchase, delOrder: delOrder, delCategory: delCategory,
    // stock
    stockAsOf: stockAsOf, inStock: inStock, sumWt: sumWt, billsOn: billsOn, purchasesOn: purchasesOn
  };
})();
