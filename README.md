# Jewellery Billing & Inventory

Billing, stock, barcode tags, daily rates, orders and reports for a jewellery
shop. Runs in any browser on a PC or a phone. Nothing to install, no internet
needed once it is open, and no monthly fee.

---

## The pricing rule it is built on

```
amount = weight × (metal rate per gram + making charge per gram)
```

Today's gold rate 14,350 · making 200 · weight 2 g
→ `2 × (14,350 + 200)` = **₹29,100**

Silver and Khamgaon work the same way, only the making charge differs.

| | Default making charge | Where to change it |
|---|---|---|
| Gold — every purity | ₹200 / gram | Daily Rates screen, or Settings → Categories |
| Silver — ornaments & articles | ₹4 / gram | same |
| Silver — pure Khamgaon quality | ₹80 / gram | same |

The rate and the making charge are **always typed in by hand** — nothing is
fetched from the internet. On any single bill line you can overwrite either
number for that one customer without disturbing the day's defaults. A line can
also be switched from ₹/gram to *% of metal value* or a *fixed ₹* amount.

Every bill total is **rounded to the nearest ₹0.50**, and the adjustment is
printed on the bill as "Round Off" so the figures still add up.

---

## Opening it

### On the shop PC

Double-click **`JewelleryBilling-Standalone.html`**. That single file contains
the whole program.

*(The same app is also split into `index.html` + the `css/` and `js/` folders,
which is what you edit if you want to change something. Rebuild the single file
afterwards — see "Changing the code" below.)*

### On a phone or tablet

The phone needs to reach the app over the network. The easiest way, and it is
free:

1. Open **https://app.netlify.com/drop** on the PC.
2. Drag the whole `WEBSITE` folder onto that page.
3. It gives you a web address like `https://something.netlify.app`.
4. Open that address on the phone → menu → **Add to Home screen**.

It now behaves like a normal app: its own icon, full screen, and it keeps
working when there is no signal.

Put the same address on the PC too and use "Install app" in Chrome or Edge.

> **Important:** each device keeps its own data. A bill made on the phone does
> not appear on the PC. Use one device as the main billing machine, and move
> data between devices with the backup file (below). If you need the phone and
> the PC to share live data, that needs a small server on the shop PC — say the
> word and it can be added.

---

## Backup — please read this

All your data lives inside the browser on that one device. If the browser data
is cleared, or the phone is lost, the data goes with it.

**Settings → Backup & data → Download backup** writes one `.json` file with
every bill, item, order, rate and setting. Keep it on a pendrive or in Google
Drive. Do it at the end of each day, or at least weekly.

The same file restores everything — that is also how you copy your shop onto a
new PC or phone: download the backup on the old device, then **Restore from
backup** on the new one.

---

## What each screen does

**Dashboard** — today's rates with the up/down against the previous day,
today's sale and purchase totals, gold and silver in stock, and the four
buttons you press most.

**Daily Rates** — set the rate per gram for every purity, every morning. Type
a rate, press Enter, it jumps to the next box; press Enter on the last one to
save. "Copy previous" fills the whole column from the last known rates so you
only edit what moved. Making charges can be adjusted in the same table. The
history table below shows every past rate with the change and the percentage.

**Billing** — scan a tag or type an item code and press Enter, and the item
drops onto the bill with today's rate and its making charge already filled in.
Every field stays editable. `+ Add line` bills something that was never in
stock. GST is entered by hand per bill (off, CGST+SGST, or IGST, with your own
percentages). Save, then print an A4 tax invoice or an 80 mm thermal slip.
Items on a saved bill are automatically marked sold and leave the stock.

**Inventory** — every piece with its code, weights, making charge, photo and
shelf location. Tick the items you want and press **Print tags**.

**Purchase / Stock In** — record what you bought from a supplier. Each line
becomes a stock item with its own code and barcode, and it offers to print the
tags straight away.

**Orders** — customer orders with weights, an estimate priced exactly like a
bill, the advance taken, a delivery date, and **reference photos** the customer
brings in. Prints an order confirmation. `→ Make bill` carries the order into
the billing screen with the rates refreshed to today.

**Reports** — the daily statement of **opening stock, purchases, sales and
closing stock** for every category, plus the sales register, the purchase
register and a GST summary. Any date range. Print it or export to CSV for your
accountant.

**Settings** — shop name, address, GSTIN, logo, bill numbering, the categories
and their making charges, GST defaults, the terms printed on every bill, and
backup.

---

## Stone weight

Each item and each bill line has three choices:

- **No stone** — nothing about stones appears anywhere.
- **Included in weight** — the stone is part of the gross weight, metal is
  charged on the **full gross weight**, and the stone weight is printed
  separately on the bill for the customer to see.
- **Excluded** — the stone weight is deducted, metal is charged on the **net
  weight** only, and the stone is billed separately at its own rate or a value
  you type. Printing the stone weight here is optional — there is a tick box
  on the line, off by default.

---

## Barcodes, tags and the scanner

Tags carry a **Code 128** barcode, which every hand scanner reads. A scanner
behaves like a keyboard: click the scan box on the billing screen and scan —
the item is added. Nothing to configure.

Two tag layouts:

- **Label roll** — 76 × 13 mm butterfly/dumbbell tag. Barcode on one wing,
  item name, weights and purity on the other, and the neck wraps around the
  ornament. One tag per page on a label printer.
- **A4 sheet** — larger 45 × 26 mm card tags tiled on a normal A4 page with
  cut guides. Use this if you do not have a label printer.

Item photos print on the tag and on the bill.

### Printer settings that matter

When the print dialog opens, set **Margins: None** and switch **Headers and
footers off**, otherwise the browser adds its own page numbers and shifts the
layout. Tick "Background graphics" so the shaded totals box prints. Chrome and
Edge remember these after the first time.

---

## Keyboard shortcuts (PC)

| Key | Does |
|---|---|
| `F2` | New bill |
| `F3` | Inventory |
| `F4` | Daily rates |
| `F6` | Reports |

---

## Changing the code

The working source is `index.html` plus:

```
css/app.css        screen styles
css/print.css      invoice, slip and tag layouts
js/lib/code128.js  barcode generator
js/core/util.js    money, weights, dates, amount-in-words, image resizing
js/core/db.js      storage (IndexedDB, falls back to localStorage)
js/core/store.js   categories, rates, and the pricing engine
js/core/ui.js      modals, toasts, form builders
js/core/print.js   invoice / slip / tag / order-sheet builders
js/views/*.js      one file per screen
js/app.js          navigation and start-up
```

After editing, rebuild the single-file version:

```bash
powershell -ExecutionPolicy Bypass -File build-standalone.ps1
```

The pricing logic is all in `Store.calcLine` and `Store.calcBill` in
`js/core/store.js` — that is the only place the money maths lives.

---

## Things it does not do yet

- Live sharing between the phone and the PC (needs a small server).
- Old gold / silver exchange deducted on the bill.
- Customer ledger and udhaar (credit) tracking.
- Karigar (goldsmith) issue-and-receive tracking.

Any of these can be added — they are not hard, they were just outside what was
asked for.
