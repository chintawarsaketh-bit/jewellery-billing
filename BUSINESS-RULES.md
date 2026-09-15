# Business Rules — Jewellery Store

**Proprietor:** Saketh Chintawar
**Document prepared:** 15 September 2026
**Purpose:** The complete record of how this shop prices, stocks, bills and
runs. Every figure below was specified by the owner. Nothing here is assumed
or taken from any outside source.

> **How to read this document.** Every rate and charge in this shop is entered
> **by hand**. Nothing is ever fetched from the internet, and no figure updates
> itself unless this document says so. Defaults exist only to save typing — all
> of them can be overridden, and several can be overridden on a single line of a
> single bill without disturbing the shop's settings.

---

## 1. What the shop deals in

Two metals, each split into categories. A category decides three things: the
rate per gram, the default making charge, and the default wastage.

### 1.1 Gold — eight purities

| Category | Purity mark | Tag code | % of 24K |
|---|---|---|---|
| Gold 24K | 999 | 24K | 100% |
| Gold 23K | 958 | 23K | 95.8% |
| **Gold 22K** | **916** | **22K** | **92%** |
| Gold 21K | 875 | 21K | 87.5% |
| Gold 20K | 833 | 20K | 83.3% |
| Gold 18K | 750 | 18K | 75% |
| Gold 14K | 585 | 14K | 58.5% |
| Gold 9K | 375 | 9K | 37.5% |

### 1.2 Silver — six categories

| Category | Purity | Tag code | Notes |
|---|---|---|---|
| Silver 999 Fine | 999 | FINE | |
| **Silver Khamgaon Pure** | 999 | KHAM | The shop's premium line — own making charge |
| Silver 925 Sterling | 925 | 925 | |
| Silver Ornaments | — | ORN | |
| Silver Payal / Anklet | — | PYL | |
| Silver Articles / Utensils | — | ART | |

New categories can be added at any time. A category that already has stock or
bills against it is never deleted — it is switched off instead, so old bills
keep making sense.

---

## 2. The daily rate

**Rule: the rate is set by hand, every day, by the owner.**

- Both gold and silver rates are entered fresh each morning.
- The shop tracks the **rise and fall** against the previous entry — every rate
  shows the change in rupees and as a percentage.
- A full history of every rate ever entered is kept, by date and category.
- If a morning is missed, the **last rate entered stays in force** until it is
  replaced. It is never silently zeroed.

### 2.1 The 24K linkage

**Rule: the owner enters the 24K gold rate only. Every other gold purity is
worked out from it.**

Each gold category carries its own **percentage of 24K** (the last column of
the table in §1.1). The headline rule set by the owner:

> **22K is 8% less than 24K** — i.e. 92% of the 24K rate.

Worked example, 24K entered at **₹15,650/g**:

| | % of 24K | Rate/g |
|---|---|---|
| 24K | 100% | 15,650.00 |
| 23K | 95.8% | 14,992.70 |
| **22K** | **92%** | **14,398.00** |
| 21K | 87.5% | 13,693.75 |
| 20K | 83.3% | 13,036.45 |
| 18K | 75% | 11,737.50 |
| 14K | 58.5% | 9,155.25 |
| 9K | 37.5% | 5,868.75 |

Two safeguards on this:

1. The derived rates are **filled in for review, not committed**. The owner sees
   them all, can correct any single one by hand, and only then saves.
2. Every percentage is editable. The shop is not locked to true purity ratios —
   22K is 92%, not the textbook 91.6%, precisely because that is this shop's
   rule and it leaves room for margin.

Silver rates are entered directly per category. There is no equivalent linkage.

---

## 3. Making charges

**Rule: making charge is a rate per gram, set by hand, changeable on the spot.**

| Applies to | Default making charge |
|---|---|
| **Gold — every purity** | **₹200 per gram** |
| **Silver — ornaments and articles** | **₹4 per gram** |
| **Silver — pure Khamgaon quality** | **₹80 per gram** |

Three levels of override, each beating the one above it:

1. **Shop default** — set per category, changed in settings or on the rates screen.
2. **Per item** — a particular piece can carry its own making charge.
3. **Per bill line** — changed for one customer, on one bill, without touching
   anything else.

A line can also be switched from ₹-per-gram to a **percentage of the metal
value**, or to a **flat rupee amount**, when a piece calls for it.

---

## 4. Wastage

**Rule: wastage is a percentage added to the weight before pricing. It applies
to every category except 24K gold.**

24K is pure gold sold as pure gold — no wastage is charged on it, and the field
does not appear.

The owner's worked example:

> 2 grams + 10% wastage, at the 22K rate, with ₹100 per gram making charge.

```
Net weight        2.000 g
+ 10% wastage     0.200 g
= Chargeable      2.200 g

2.200 × (14,350 + 100)  =  ₹31,790
```

### 4.1 Which weight the making charge sits on

There are two defensible readings, and the shop can pick either:

| Setting | Making charged on | Result for the example above |
|---|---|---|
| **Weight after wastage** (current setting) | 2.200 g | **₹31,790** |
| Original net weight | 2.000 g | ₹31,770 |

The difference is ₹20 on this example. The shop is currently set to the first.
Changing it is a single switch and takes effect on new bills only.

Each category carries a **default wastage %** for new items, and it can be
changed on any single line.

---

## 5. Stone policy

**Rule: stone weight is handled three ways, and the customer always sees the
truth about which one applies.**

| Mode | Metal is charged on | Stone weight printed on bill? |
|---|---|---|
| **No stone** | Full weight | Nothing about stones appears at all |
| **Included** | The **full gross weight** | **Yes** — shown separately, for the customer's information |
| **Excluded** | The **net weight** (gross − stone) | **Optional** — off by default |

The rule as set by the owner: *stone weight is shown separately when it is
included; when it is excluded it need not be shown, and is optional.*

### 5.1 Stone value

The stone carries a **price of its own**, separate from the metal:

- Enter a **stone rate per gram** and the value is worked out, or
- Enter a **flat stone value in rupees** to override it entirely.

A stone description (e.g. *CZ / American diamond*), a stone piece count, and the
stone rate are all recorded against the item and carried onto the bill.

> **Correction made 15 September 2026.** Stock brought in through a purchase was
> carrying the stone's *weight* but not its *price*, so the stone was billed at
> zero on anything bought from a supplier. Stone rate, value and description are
> now recorded at the point of purchase and follow the piece through to the bill.

---

## 6. How an amount is calculated

The single rule the whole shop runs on:

```
amount  =  weight × ( rate per gram  +  making charge per gram )
```

With wastage, the weight is raised first:

```
chargeable weight =  net weight × ( 1 + wastage% )
amount            =  chargeable weight × ( rate + making )
```

### 6.1 Worked examples

**Gold, the owner's original example**

```
Today's 22K rate   ₹14,350 /g
Making charge      ₹200 /g
Weight             2 g

2 × (14,350 + 200)  =  ₹29,100
```

**Silver ornaments**

```
Silver rate        ₹92 /g
Making charge      ₹4 /g
Weight             100 g

100 × (92 + 4)  =  ₹9,600
```

**Pure Khamgaon silver**

```
Silver rate        ₹92 /g
Making charge      ₹80 /g
Weight             10 g

10 × (92 + 80)  =  ₹1,720
```

**Gold with stone excluded**

```
Gross weight       12 g
Less stone          2 g
Net weight         10 g   ← metal charged on this
Stone rate         ₹750 /g  →  stone value ₹1,500

(10 × (14,350 + 200)) + 1,500  =  ₹147,000
```

### 6.2 Order of operations on a full bill

1. Each line is priced by the rule above, plus its stone value and any other
   charge on that line.
2. Line amounts are added together → **sub total**.
3. Discount is deducted (either a rupee amount or a percentage).
4. Shop-level other charges are added (hallmarking, polish, and the like).
5. The result is the **taxable value**.
6. GST is applied to the taxable value.
7. The total is **rounded to the nearest ₹0.50**.
8. Any advance already taken, and any amount received, are deducted to give the
   **balance due**.

---

## 7. Rounding

**Rule: every bill total is rounded to the nearest ₹0.50.**

The difference is shown on the bill as a **Round Off** line, so the figures
still add up and nothing is hidden from the customer.

| Amount before rounding | Bill total | Round off |
|---|---|---|
| 1,234.20 | 1,234.00 | −0.20 |
| 1,234.30 | 1,234.50 | +0.20 |
| 1,234.76 | 1,235.00 | +0.24 |

The total is also written out in words, in the Indian system
(*Rupees Five Lakh Eighty Five Thousand … Only*), including paise.

---

## 8. GST

**Rule: GST is entered by hand on every bill. Nothing is assumed.**

- GST can be **switched off entirely** for a bill.
- **CGST + SGST** for a sale within the state, or **IGST** for another state.
- The percentages are typed in. Shop defaults are **CGST 1.5% + SGST 1.5%**
  (3% total), and **IGST 3%** — all editable, per bill.
- The shop's GSTIN, the customer's GSTIN, and a GST note all print on the bill.
- A GST summary across any date range is available for the accountant, split by
  rate, showing taxable value, CGST, SGST, IGST and total tax.

---

## 9. Hallmarking — HUID

**Rule: the HUID replaces the HSN number on the item rows of a bill. If a piece
has no HUID written, nothing is printed for it.**

- HUID is recorded per piece — at purchase, or on the item at any time.
- If **no item on a bill** carries a HUID, the HUID column does not appear on
  the bill at all. No blank boxes are printed.
- If some items carry one and others do not, the column appears and the pieces
  without a HUID show a dash.

> **A caution worth recording.** A HUID is a hallmarking identity number, not a
> tax code. A GST tax invoice is normally still expected to carry an HSN. The
> shop therefore keeps **one shop-wide HSN** (default `7113`) which appears only
> in the small tax-summary block at the foot of the bill, never on the item
> rows. Clearing that setting removes the block entirely. This is the owner's
> call to make; the instruction to replace HSN with HUID on the item rows has
> been followed as given.

---

## 10. Barcode tags

**Rule: every piece of stock carries a barcode tag, and tags are printable.**

- Each piece gets a unique stock code, generated in sequence, which is also the
  barcode value.
- Tags carry: the barcode, the code in readable text, the item name, the shop's
  short name, the purity, and the **gross / stone / net weights**.
- **A photograph of the item prints on the tag.**

Two tag layouts:

| Layout | Size | For |
|---|---|---|
| Butterfly / dumbbell label | 76 × 13 mm | A label-roll printer; the neck wraps around the ornament |
| Card tag on an A4 sheet | 45 × 26 mm | A normal printer — many to a page, with cut guides |

Tags can be printed one at a time, or in a batch for everything just received
from a supplier, with a copy count.

### 10.1 Reading a tag

Two ways, both ending in the same place:

1. **A hand scanner** — USB or Bluetooth. It behaves as a keyboard; scanning a
   tag drops the piece straight onto the bill.
2. **The mobile camera** — point the phone at the tag. In billing it stays open
   and keeps scanning, so several pieces can be added one after another, with a
   click and a short vibration on each successful read.

---

## 11. The bill

Two printed formats, both carrying the shop's logo and item photographs:

| Format | Use |
|---|---|
| **A4 / A5 tax invoice** | The full GST invoice — item table, weights, rates, making, HUID, tax summary, amount in words, terms, signature blocks |
| **80 mm thermal slip** | Quick counter slip, same figures in compact form |

Every bill records: bill number, date and time, customer name, phone, address
and GSTIN, payment mode, a free-text note, and the shop's terms and conditions.

Bill numbering runs in sequence with a settable prefix, and the next number can
be corrected by the owner at any time.

**Standing terms printed on every bill** (editable):

1. Goods once sold will not be taken back, only exchanged as per shop policy.
2. Exchange / buy-back is valued at the prevailing rate on the day of exchange,
   less applicable deductions.
3. Making charges, wastage and stone value are not refundable.
4. Please retain this bill — it is required for any exchange, repair or buy-back.
5. Subject to local jurisdiction.

---

## 12. Stock

Every piece is recorded individually, with: stock code, name, category, gross
weight, stone weight and mode, net weight, wastage, making charge, HUID, piece
count, purchase value, supplier, shelf location, a photograph, and its status.

A piece is **in stock**, **sold**, or **returned to supplier**. Saving a bill
marks the pieces on it as sold and removes them from stock automatically.
Cancelling a bill puts them back.

---

## 13. Purchases and suppliers

**Rule: every purchase from a person is kept together under that person's name,
from the very first entry.**

A purchase records the date, the supplier, the supplier's own bill number, and
the lines received. **Each line becomes a stock piece** with its own code and
barcode, ready to tag — carrying its weights, stone details and price, wastage
and HUID.

### 13.1 Supplier folders

Searching a supplier's name — *Nimesh*, for example — opens their folder,
showing everything ever bought from them:

- **Total purchased** in rupees, and the date of the first entry
- **Total net weight** received, and gross
- **Items received**, and how many are still in stock
- **Average value per entry**
- Every purchase, listed with date, their bill number, items, weight and amount
- Every piece received from them, with its current status
- The whole folder exportable to a spreadsheet

Supplier names auto-complete from those already used, so one person does not end
up split across three spellings.

---

## 14. Orders

Customer orders and bespoke work are recorded with:

- Customer name, phone and address
- Order date and **delivery date**
- Each item: description, category, pieces, estimated weight, rate, making
  charge, wastage, stone details, size, and a note
- **Reference photographs** the customer brings in — up to six per order
- An estimate priced by exactly the same rule as a bill
- **Advance received** and **balance on delivery**
- Status: pending, in progress, ready, delivered, cancelled

An order prints as an order confirmation, including the reference photographs,
and states plainly that the final amount is calculated on the actual weight and
the rate ruling on the day of delivery, with the advance adjusted.

An order can be carried straight into a bill, with the rates refreshed to the
day of delivery.

---

## 15. Reports

**Rule: a daily statement of sale, purchase and total stock.**

For any date or date range, by category:

| | Pieces | Weight |
|---|---|---|
| **Opening stock** | ✓ | ✓ |
| **Purchases** | ✓ | ✓ |
| **Sales** | ✓ | ✓ (plus value) |
| **Closing stock** | ✓ | ✓ |

All weights are **net** — stone deducted where it is excluded.

Alongside it: a **sales register** (every bill with taxable value, GST, round
off and total), a **purchase register**, and the **GST summary**. All printable
and exportable to a spreadsheet.

---

## 16. People and access

**Rule: six accounts in total. No more may be created.**

| Role | Accounts allowed |
|---|---|
| **Owner** | **3** |
| **Worker** | **3** |

Logins are by **phone number or ID, with a password**.

### 16.1 What each role may see

| Section | Owner | Worker |
|---|---|---|
| Daily rates / prices | ✓ | ✓ |
| Inventory | ✓ | ✓ |
| Billing | ✓ | ✓ |
| Purchases and supplier folders | ✓ | — |
| Orders | ✓ | — |
| Reports — sale, purchase, stock, GST | ✓ | — |
| Settings, rates setup, making charges | ✓ | — |
| Staff accounts | ✓ | — |
| Backup and restore | ✓ | — |

Workers see **three sections only**: price, inventory and billing. Everything
else is the owner's.

---

## 17. Where the shop works

- **On the shop PC and on any phone**, with the same login.
- **Changes reach every device within seconds** — a rate set on the PC is on the
  counter phone immediately; a bill made on the phone is in the PC's books.
- **Works with no internet.** If the connection drops, billing continues
  uninterrupted and catches up when it returns.
- Installs with its own icon on both phone and PC.

---

## 18. Status of each instruction

Everything in this document has been specified by the owner. Most of it is in
force today; three items are being built.

| Rule | In force |
|---|---|
| Gold — all purities, silver — all categories | ✅ |
| Making charges ₹200 / ₹4 / ₹80 per gram, all changeable | ✅ |
| Rates set manually daily, with rise and fall tracked | ✅ |
| 24K entered once, all gold purities derived; 22K = 24K − 8% | ✅ |
| Wastage % on all categories except 24K | ✅ |
| Stone: included / excluded, shown separately, optional when excluded | ✅ |
| Stone **value** charged on purchases and bills | ✅ *(corrected 15 Sep 2026)* |
| `weight × (rate + making)`, rounded to ₹0.50 | ✅ |
| GST entered manually | ✅ |
| HUID replaces HSN; omitted when blank | ✅ |
| Barcode tags with photographs, two layouts | ✅ |
| Scanning by hand scanner **and** mobile camera | ✅ |
| Bill in A4 and thermal, with photographs | ✅ |
| Daily sale / purchase / stock report | ✅ |
| Orders with reference images, advance and balance | ✅ |
| Supplier folders — everything under one name | ✅ |
| Runs on PC and mobile | ✅ |
| **Login by phone / ID and password** | ⏳ being built |
| **Separate owner and worker screens; 3 + 3 accounts** | ⏳ being built |
| **Live sync to every device within seconds** | ⏳ being built |

---

## 19. Points the owner should decide

Two things are recorded as decided but are worth a second look, because both
move money:

1. **Making charge on wastage.** Currently charged on the weight *after* wastage
   (2.2 g in the worked example). On the ₹31,790 example, charging it on the
   original 2 g instead gives ₹31,770 — a ₹20 difference. Whichever is the
   shop's real practice should be confirmed.

2. **HSN on the tax invoice.** HUID now replaces HSN on the item rows as
   instructed. A shop-wide HSN still prints in the tax summary. If the intention
   was to remove HSN from the bill altogether, that setting should be cleared —
   but it is worth asking the shop's accountant first.

### Not yet specified

These have not been raised and are not provided for:

- **Old gold / silver exchange** deducted on the bill against a new purchase
- **Customer ledger / udhaar** — credit given and recovered
- **Karigar (goldsmith) tracking** — metal issued and ornaments received back
- Repair jobs taken in
- Scheme or instalment (monthly deposit) accounts
