# Medico — Pharmacy Management System

A complete medical-store / pharmacy application: point-of-sale billing with GST, batch-wise
inventory with expiry tracking, returns and exchanges, patient records, and reporting.

One codebase runs on **web, Android, iOS and desktop** (Expo + React Native + `react-native-web`).

---

## Quick start

```bash
npm install
npm run web        # opens in the browser
npm run android    # Android device / emulator (needs Expo Go or a dev build)
npm run ios        # iOS simulator (macOS only)
```

**Demo logins** (change them in *Staff & access* before real use):

| Username     | Password    | Role        |
| ------------ | ----------- | ----------- |
| `admin`      | `admin123`  | Full access |
| `pharmacist` | `pharma123` | Counter + stock |

The first run seeds a working shop, not an empty shell:

- ~100 real products (medicines, supplements, pads, face washes, mouth fresheners, surgicals,
  devices) with batch-wise stock,
- **90 days of trading history** — ~700 bills, 34 patients, returns, khata dues and a weekly
  distributor delivery cycle, generated from a fixed seed so it's identical every time,
- deliberate alert states: 4 expired batches, a few expiring inside 90 days, a handful of
  products below reorder level.

So the dashboard, charts, reports, patient histories and alerts all have real content the
moment you sign in. To wipe it and start clean, clear site data for `localhost:8081`.

---

## What it does

### Billing
- Type-ahead search across **brand name, salt composition, aliases and barcode** — typing
  `pcm`, `paracetamol` or `dolo` all find Dolo 650. Tolerates typos (`azthr` → Azithral).
- **FEFO batch picking** — the first-expiring sellable batch is chosen automatically, and the
  pharmacist can override it from the batch list.
- Per-line rate and discount, plus a bill-level discount in **% or flat ₹**.
- GST computed the Indian retail way: MRP is tax-**inclusive**, so tax is back-calculated and
  split into CGST/SGST per slab. Round-off to the rupee is optional.
- **Split payments** — cash, UPI, card, wallet, net banking, cheque and credit (khata) in any
  combination on one bill, with cash-tendered → change-due calculation.
- Hold a bill and resume it later; cancel a bill and stock goes back on the shelf.
- Schedule H/H1/X items prompt for doctor name and prescription reference.
- Patient allergies show as a red banner at the counter.

### Inventory
- Products carry **form** (tablet, capsule, syrup, tube, injection, drops, inhaler, sachet,
  device…), **strength in mg/ml/%**, pack size, units per pack, HSN, GST slab, drug schedule,
  rack location and reorder level.
- Stock lives in **batches** — batch number, expiry (MM/YY), quantity, cost, MRP, supplier.
  This is what makes expiry tracking and FEFO possible.
- **Stock entry (GRN)**: enter the distributor's invoice, including free/scheme goods, which
  dilute the effective cost per unit so margins stay honest.
- Alerts screen: expired stock (with one-click write-off), expiring within 30/90 days,
  low stock, and **dead stock** (capital sitting idle for 90+ days).
- Expired batches can never be billed — checked on the line, not just displayed.
- Same-salt **substitute suggestions** when something is out of stock.

### Returns & exchange
- Find the original bill by invoice number, patient name or mobile.
- Return part or all of a line; you can never return more than was sold.
- Refunds use the **discounted rate the customer actually paid**, mirroring the bill-level
  discount share.
- **"Put back in stock" is a per-line toggle** — damaged or opened goods are refunded but
  written off, and expired goods are never restocked.
- Three settlement types: straight **refund**, **exchange** (pick replacements, pay or collect
  the difference), or **credit note** against the patient's account.
- Return window (default 30 days) is enforced with a clear message.

### Patients
- Auto-generated **patient ID** (`PT-000123`) plus phone-first lookup — customers recite their
  number, not an ID.
- Full purchase history, most-bought items, lifetime spend, loyalty points, khata balance.
- Clinical fields that matter at a counter: allergies, chronic conditions, blood group, doctor.
- **Refill reminders** — flags chronic medicines a patient is overdue to re-buy.
- Send or re-send any bill on **WhatsApp** (or SMS / share sheet) from the bill or the patient.

### Reports & dashboard
Interactive **area charts** with gridlines, an average marker and hover/touch tooltips;
**donut** breakdowns of payment mix; ranked bar lists for best sellers; and stat cards showing
period-over-period deltas (today vs yesterday, month vs last month). Underneath: revenue,
gross profit and margin, discounts given, **rate-wise GST summary** (CSV export), collection
by payment method, staff performance, khata follow-up list, and inventory valuation at cost
and MRP.

### Access control
Per-user accounts with **salted, key-stretched password hashes** (600-round SHA-256), account
lockout after 5 failed attempts, 12-hour sessions, three roles (admin / pharmacist / cashier)
enforced at the router *and* in the UI, and an audit log of logins, bills and returns.

---

## Architecture

```
src/
  domain/       types.ts (the whole data model) · defaults.ts (options, settings, role map)
  db/           storage.ts (adapter) · collection.ts (CRUD+index) · database.ts
                seed.ts (catalogue + opening stock) · seedHistory.ts (90-day demo data)
  services/     pricing · billing · returns · stock · purchases · patients · auth
                reports · receipt · share          ← all business logic, zero UI
  state/        DbContext · AuthContext · CartContext · NavContext
  components/
    atoms/      Txt · Btn · Input · Select · Card · Badge
    molecules/  Screen · Sheet · Table · Toast · Stepper · StatCard · EmptyState
                Chart (AreaChart · Sparkline · Donut · BarList)
    organisms/  ProductSearch · BatchPicker · PaymentSheet · PatientPicker
                PatientForm · ShareBillSheet · ExpiryPill
  navigation/   AppShell (responsive frame) · Router · routes.ts
  screens/      one file per screen
  theme/        tokens.ts · ThemeProvider (light/dark)
```

**The rules that keep it reusable**

1. *No business logic in screens.* Screens read from `services/`; the services take a
   `Database` and plain arguments, so they are unit-testable without React.
2. *No raw colours, sizes or fonts in components.* Everything resolves through
   `theme/tokens.ts`, so re-branding is one file.
3. *One primitive per job.* All text is `<Txt>`, all dialogs are `<Sheet>`, all lists are
   `<Table>`. Adding a screen is composition, not new CSS.
4. *All money maths in `services/pricing.ts`* — one place computes tax, discount and
   round-off, so a bill, a return and a report can never disagree.

### Data layer

Everything above `db/storage.ts` talks to a `StorageAdapter` interface. Today that's
AsyncStorage (localStorage on web, native storage on device). Reads are synchronous in memory
so the counter never waits; writes are queued and flushed in the background, with
`db.flushAll()` awaited after money-critical actions.

**To move to SQLite or a cloud backend**, implement `StorageAdapter` (or swap `Collection`'s
internals) — no screen or service changes. Suggested paths:
- **Offline-first native**: `expo-sqlite`.
- **Multi-till / multi-branch**: Supabase or Postgres behind a thin REST layer; keep the local
  store as a cache and reconcile on reconnect. Invoice numbering already goes through
  `db.nextNumber()`, which is the single place to swap for server-side sequences.

Backups: *Settings → Download backup (JSON)* exports everything; `db.importAll()` restores it.

---

## Deploying

**Web** (works today — this is a PWA-ready static site):
```bash
npm run build:web        # outputs ./dist
```
Upload `dist/` to Netlify, Vercel, Cloudflare Pages or any static host.

**Android / iOS** (via EAS):
```bash
npm install -g eas-cli
eas login && eas build:configure
eas build --platform android --profile production
eas build --platform ios --profile production
```
Before store submission, add real assets — put PNGs in `assets/` and re-add `icon`,
`splash.image`, `android.adaptiveIcon.foregroundImage` and `web.favicon` to `app.json`
(they were removed so the project builds without placeholder files).

**Desktop**: wrap the web build with [Tauri](https://tauri.app) (smallest binary) or Electron,
or just install the web app as a PWA — it already runs full-screen with a sidebar layout.

**Native printing**: `printHtml()` prints directly on web. For thermal printers on
Android/iOS, add `expo-print` and call `Print.printAsync({ html })` in
`services/share.ts` — it's a two-line change, isolated to that one function.

---

## Verification

```bash
npm run typecheck        # tsc --noEmit — passes clean
npm run build:web        # metro bundle — builds clean
```

The pricing, hashing, search and expiry logic were smoke-tested against 38 assertions covering
GST back-calculation, discount stacking, tax reconciliation after a bill-level discount,
split-payment totals, change due, password verification, fuzzy medicine matching, MM/YY expiry
parsing and Indian digit grouping.

---

## Notes and limits

- Data is stored **on the device**. Two tills will not see each other's stock until you move
  the adapter to a shared backend (see *Data layer*).
- WhatsApp delivery uses the `wa.me` deep link, which opens the app with the message
  pre-filled — the user still taps send. Fully automated sending requires the WhatsApp
  Business Cloud API; replace `sendWhatsApp()` in `services/share.ts` when you have a number
  approved.
- Password hashing runs on-device in JS. When you add a server, hash with bcrypt/argon2 there;
  `hashPassword`/`verifyPassword` are the only two functions to swap.
- GST is computed as CGST+SGST (intra-state). Add IGST handling if you bill across states.
