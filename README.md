<div align="center">
 
# 🏔️ Himalayan Supreme
 
### Online store for Silajeet, Dry Fruits & Organic Oils — delivered across Pakistan
 
*A full-stack MERN + TypeScript e-commerce platform with batch-and-expiry inventory, cash-on-delivery order confirmation, courier integration and a complete admin panel.*
 
<br/>
 
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
<br/>
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)
<br/>
![Vitest](https://img.shields.io/badge/Vitest-150_tests-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)
 
<br/>
 
![Status](https://img.shields.io/badge/status-in_development-orange?style=flat-square)
![Admin panel](https://img.shields.io/badge/admin_panel-complete-success?style=flat-square)
![PostEx](https://img.shields.io/badge/PostEx_API-live-success?style=flat-square)
![Storefront](https://img.shields.io/badge/storefront-next-yellow?style=flat-square)
![License](https://img.shields.io/badge/license-private-lightgrey?style=flat-square)
 
<br/>
 
[Overview](#-overview) •
[Features](#-features) •
[Architecture](#%EF%B8%8F-architecture) •
[Getting Started](#-getting-started) •
[Business Rules](#-business-rules) •
[Roadmap](#%EF%B8%8F-roadmap)
 
</div>
 
---
 
## 📖 Overview
 
**Himalayan Supreme** is an online store for a Pakistan-based business selling natural products: **silajeet (shilajit), dry fruits and organic oils**. It is designed around how small e-commerce businesses in Pakistan actually work:
 
| 🇵🇰 Local reality | 💡 How the store handles it |
|---|---|
| Most customers pay **cash on delivery** | Every COD order is **confirmed by phone** before packing, with 3 logged call attempts |
| Fake and refused COD orders cost money | **Fake-order protection**: per-phone history, risk badges, blocking, daily order limits |
| Natural products have **expiry dates** | Stock tracked **per batch**; first-expiry-first-out packing; sales stop 7 days before expiry |
| Customers often order on **WhatsApp** | Admin can create **manual orders**; one-click WhatsApp messages from templates |
| Courier coverage varies by city | **350 Pakistani cities** mapped to delivery zones; **PostEx API** for booking and tracking |
| Many customers don't use email | **Phone required, email optional**; guest checkout, no account needed |
 
> 🧑‍💻 **Code name:** `HimalayanSupreem` · **Language:** English · **Currency:** PKR (whole rupees) · **Time zone:** PKT (UTC+5)
 
---
 
## 📊 Project status
 
| Area | Progress |
|---|---|
| ⚙️ Release 1 backend | ![96%](https://progress-bar.xyz/96) |
| 🚚 Release 1.5: PostEx API | ![100%](https://progress-bar.xyz/100) |
| 🛠️ Admin panel | ![100%](https://progress-bar.xyz/100) |
| 🛍️ Storefront | ![10%](https://progress-bar.xyz/10) Layout and theme done; **building next** |
 
**Left for Release 1 backend:** error monitoring and daily backups (both need external accounts).
 
---
 
## ✨ Features
 
### 🛍️ Customer storefront
 
| | Feature |
|---|---|
| 🔎 | Browse by category, search, and filter by **price, size/weight and availability** |
| 📦 | Each **size/weight variant** has its own price and stock |
| 🏷️ | Sale prices shown per size; discount codes in the cart |
| 🧾 | Full product details: ingredients, allergens, storage, usage, origin, **batch number and best-before date** |
| 📜 | **Certificates** shown as watermarked, view-only images (no download) |
| 🛒 | Cart saved on the server, so abandoned carts can be measured |
| 💵 | **Guest COD checkout**: phone required, email optional, city picked from a list |
| 🚚 | Delivery charge and estimate based on the customer's city zone, with free delivery above a threshold |
| 🔢 | Unique order number `ORD-YYMMDD-NNNN` and confirmation page |
| 📍 | Order tracking by order number + phone, and cancellation requests before packing |
| ⭐ | Reviews **only from delivered orders**, through a secure one-time link |
| 💬 | Floating **WhatsApp chat** button on every page |
| 🌗 | Light and dark mode; mobile-first; WCAG AA contrast |
 
### 🛠️ Admin panel — ✅ complete
 
<details>
<summary><b>📋 Orders & fulfilment</b></summary>
 
<br/>
 
- Order list with status chips, search (order number, phone, name), filters, risk and flag badges
- **Built for phone use**: tap-to-call, WhatsApp button, customer card first
- Log confirmation calls (outcome + note), confirm, cancel, approve or decline cancellation requests
- Edit address and contact details before packing (audited)
- **Pack** with batch choice (earliest expiry suggested), **undo packing**, ship, delivered, delivery failed, re-attempt, returned (restock or write off per item)
- **Manual orders** for WhatsApp and phone customers, with the same stock and risk rules as website orders
- Printable **invoice (A4)** and **packing slip (A5)** with batch numbers and expiry dates
 
</details>
 
<details>
<summary><b>🚚 PostEx courier integration</b></summary>
 
<br/>
 
- Book parcels straight from the order screen, safe against double clicks
- Download the airway bill (PDF label); create the load sheet for the rider
- **Automatic tracking every 2 hours**: picked up → Shipped, delivered → Delivered, coming back → Delivery failed
- **Automatic COD payment matching** every day, with PostEx's real fees used in the profit report
- Needs-attention list: failed attempts, parcels not picked up, no movement, unpaid COD
- City matching: 266 of 350 cities served by PostEx; TCS and Leopards handled with manual tracking entry
 
</details>
 
<details>
<summary><b>📦 Catalog, inventory & certificates</b></summary>
 
<br/>
 
- Products and categories: create, edit, publish, unpublish, archive
- Variants with their own SKU, price, cost, shipping weight and low-stock threshold
- Product photos with alt text, reordering and a main photo (Cloudinary)
- **Batches**: receive, edit, adjust with a reason, full movement history
- Alerts for stopped selling, expiring soon (60 days) and low stock; "Run stock check now"
- **Certificates**: private storage, watermarked preview, linked to products and batches
 
</details>
 
<details>
<summary><b>💰 Money: COD, refunds & promotions</b></summary>
 
<br/>
 
- **COD to collect**: unpaid COD across all couriers, bulk "mark as paid", CSV export
- **Refunds**: damaged or incorrect items only, per item, capped at what was paid
- **Promotions**: discount codes, product, category and seasonal sales; percent or fixed; dates, usage limits and per-phone limits
 
</details>
 
<details>
<summary><b>👥 Customers, reviews & risk</b></summary>
 
<br/>
 
- Customer history per phone number: orders, deliveries, refusals, cancellations
- **Risk badges** (high at 2+ refusals); block and unblock with a reason
- Review moderation queue: publish, hide or remove with a private reason
 
</details>
 
<details>
<summary><b>📈 Reports & analytics</b></summary>
 
<br/>
 
Every report has date presets, a custom range and **CSV export**.
 
| Report | Shows |
|---|---|
| Sales | By day, product, size, category and courier |
| Profit | Product cost, packaging, courier fees and discounts, with warnings for missing costs |
| Stock | Current stock, batches, expiring soon, low stock |
| Delivery & COD | Orders by status, failed deliveries, COD still held by each courier |
| Cancellations & refunds | Reasons and amounts |
| Promotions | Orders and discount given per promotion |
| Risk overview | Refusals and cancellations by phone and city |
| Website | Visitors, funnel (view → cart → checkout → order), top searches, traffic sources, abandoned carts |
 
</details>
 
<details>
<summary><b>⚙️ Settings, policies & notifications</b></summary>
 
<br/>
 
- Store details and logo; order, delivery, stock and risk rules
- **Delivery zones** (flat or weight-based), default zone, city list, blocked cities
- **Policy pages** (refund, privacy, delivery, terms, review rules), marked "needs review" until approved
- **Notification templates** with placeholders and preview; automatic email; WhatsApp click-to-send
- **Activity log** of every important admin action
 
</details>
 
---
 
## 🏗️ Architecture
 
```mermaid
flowchart TB
    C["👤 Customer<br/>(mobile / desktop)"] --> FE
    A["🧑‍💼 Admin"] --> FE
 
    subgraph FE["React + Vite client (TypeScript)"]
        SF["🛍️ Storefront  /"]
        AD["🛠️ Admin panel  /admin/*<br/>(lazy-loaded)"]
    end
 
    FE -- "REST API · JSON over HTTPS" --> API
 
    subgraph API["Express API server (TypeScript)"]
        R["routes → controllers → services → models"]
        P["🔌 Provider layer"]
        J["⏰ Scheduled jobs (PKT)"]
    end
 
    API --> DB[("🍃 MongoDB Atlas")]
    API --> CL["☁️ Cloudinary"]
    API --> EM["✉️ SMTP email"]
    API --> PX["🚚 PostEx API"]
```
 
### 🔌 Provider layer
 
Checkout and order code never call a provider directly, so new providers can be added later without changing that code.
 
| Provider | Now | Later |
|---|---|---|
| 💳 Payments | Cash on delivery | Online payment gateway (Release 3) |
| 🚚 Couriers | **PostEx API**; TCS and Leopards with manual entry | TCS / Leopards APIs (Release 3) |
| 🔔 Notifications | Automatic email; WhatsApp click-to-send | WhatsApp Business API (Release 3) |
 
### ⏰ Scheduled jobs
 
| When | Job |
|---|---|
| Daily | Expiry and sell-by check, stock shortfall flags, low-stock alerts, abandoned carts |
| Every 2 hours | PostEx tracking sync |
| Daily 06:40 | PostEx COD payment check |
 
---
 
## 🧰 Tech stack
 
| Layer | Technologies |
|---|---|
| **Frontend** | React · Vite · TypeScript · Tailwind CSS v4 · React Router · TanStack Query · lucide-react · Recharts |
| **Backend** | Node.js · Express · TypeScript (ES Modules) · Mongoose |
| **Database** | MongoDB Atlas, with multi-document transactions for every stock change |
| **Media** | Cloudinary: public product photos; private, signed, watermarked certificate images |
| **Email** | Nodemailer (SMTP) |
| **Jobs** | node-cron (Pakistan time) |
| **Auth** | bcrypt · JWT in httpOnly cookie · lockout · email password reset |
| **Quality** | Vitest (150 tests) · GitHub Actions CI |
| **Design** | "Sage & Stone" theme · Manrope font · light / dark mode |
 
---
 
## 📁 Project structure
 
```bash
Himalayan-Supreem/
├── 📄 README.md
├── ⚙️ .github/workflows/          # CI: install → type check → tests → build
│
├── 🎨 client/                     # React + Vite app  (see client/README.md)
│   └── src/
│       ├── storefront/            # 🛍️ Customer pages
│       └── admin/                 # 🛠️ Admin panel (lazy-loaded)
│
└── 🖥️ server/
    ├── .env.example               # All variables, no values
    ├── tests/                     # 🧪 Vitest suite (150 tests, 17 files)
    └── src/
        ├── config/                # env, db, cloudinary, mailer
        ├── constants/             # enums.ts and other shared constants
        ├── models/                # One Mongoose model per collection
        ├── modules/               # One folder per feature:
        │                          #   *.routes · *.controller · *.service · *.validation
        ├── providers/
        │   ├── payments/          # 💵 COD
        │   ├── couriers/          # 🚚 PostEx (API) · TCS · Leopards (manual)
        │   └── notifications/     # ✉️ Email · 💬 WhatsApp link
        ├── jobs/                  # ⏰ Scheduled jobs
        ├── middleware/            # auth · validation · errors · rate limits
        ├── types/
        └── utils/                 # money · phone · dates · errors
```
 
---
 
## 🚀 Getting started
 
### ✅ Prerequisites
 
- **Node.js** (LTS) and npm
- **MongoDB Atlas** cluster (the free tier works; it supports transactions)
- **Cloudinary** account
- **SMTP** credentials (for example a Gmail App Password)
- *(Optional)* **PostEx** merchant API token (UAT or live)
 
### 1️⃣ Clone the repository
 
```bash
git clone https://github.com/Hash-devinfo/Himalayan-Supreem.git
cd Himalayan-Supreem
```
 
### 2️⃣ Start the server
 
```bash
cd server
npm install
cp .env.example .env     # ✏️ fill in your own values
npm run dev
```
 
### 3️⃣ Start the client (new terminal)
 
```bash
cd client
npm install
npm run dev
```
 
> 💡 In development, Vite forwards API calls to the server automatically.
 
### 4️⃣ Open the app
 
- 🛍️ **Storefront:** the URL Vite prints (e.g. `http://localhost:5173`)
- 🛠️ **Admin panel:** `/admin/login`
 
### 🔐 Environment variables
 
All variables are listed in **`server/.env.example`**. Copy it to `server/.env`.
 
| Group | Used for |
|---|---|
| 🌐 App | Environment, port, client URL |
| 🍃 Database | MongoDB Atlas connection string |
| 🔑 Auth | JWT secret |
| ☁️ Cloudinary | Cloud name, API key, API secret |
| ✉️ Email | SMTP host, port, user, password, sender |
| 🚚 PostEx | `POSTEX_TOKEN`, `POSTEX_ENV` (`uat` / `live`) |
 
> ⚠️ **Never commit `.env` files.** Secrets live only in environment variables.
 
### 📜 Scripts
 
| Command | Where | Description |
|---|---|---|
| `npm run dev` | client / server | Start the development server |
| `npm run build` | client / server | Production build |
| `npm test` | server | Run all tests |
| `npx tsc -p tests` | server | Type-check the tests |
| `npm run reset-admin-password` | server | Backup admin password reset |
 
### 🧪 Sample data
 
All seed and test data (test products, the Rs 250 test delivery zone, test orders) is **fictional** and only for development. The **350 Pakistani cities** are real seed data.
 
---
 
## 📐 Business rules
 
> These rules are enforced **on the server**, not just in the UI, and are covered by automated tests.
 
| # | Rule |
|---|---|
| 📦 | Every size/weight variant has its **own price and stock** |
| 🔒 | Stock is **reserved when ordered**, **released on cancellation**, **deducted at packing**. Two customers can never buy the last unit |
| ⏳ | Batches **stop selling 7 days before expiry**; warning at **60 days**; expired stock is never sold or packed |
| 🥇 | **First-expiry, first-out**: the earliest sellable batch is shown on the product page and suggested at packing |
| 📞 | Every COD order is **confirmed by phone** before packing; it can be cancelled after **3 unanswered calls** |
| 🛡️ | **High risk** at 2+ refusals; blocked numbers can't order; max **3 orders per phone per day** |
| ⭐ | Only **delivered** orders can be reviewed; one review per product per order |
| ↩️ | Refunds **only for damaged or incorrect** items, never more than was paid |
| 🗂️ | Anything referenced by an order is **archived, never deleted**; important actions are audited |
| 💰 | Money is stored as **whole rupees** (integers) to avoid rounding errors |
 
### 🔄 Order lifecycle
 
```mermaid
stateDiagram-v2
    [*] --> New : Customer or admin places order
    New --> Attempt1 : No answer
    Attempt1 --> Attempt2 : No answer
    Attempt2 --> Attempt3 : No answer
    New --> Confirmed : Confirmed on call
    Attempt1 --> Confirmed
    Attempt2 --> Confirmed
    Attempt3 --> Confirmed
    Attempt3 --> Cancelled : 3 calls unanswered
    New --> Cancelled : Customer cancels
    Confirmed --> Cancelled
    Confirmed --> Packing : Batches chosen
    Packing --> Confirmed : Undo packing
    Packing --> Shipped : Courier + tracking
    Shipped --> Delivered : COD collected
    Shipped --> DeliveryFailed : Refused / unreachable
    DeliveryFailed --> Shipped : Re-attempt
    DeliveryFailed --> Returned : Restock or write off
    Delivered --> RefundPending : Damaged / incorrect
    RefundPending --> Refunded : Refund paid
    RefundPending --> Delivered : Refund rejected
```
 
---
 
## 🧪 Testing & CI
 
- **150 automated tests in 17 files**, run against a throwaway MongoDB replica set. The real database is never touched.
- They cover the rules where **money and stock** move:
  - Reservations, including two customers ordering the last unit at once
  - Sell-by cutoff
  - Packing and undo packing
  - Returns and refunds
  - Delivery charges and discounts
  - PostEx (against a fake PostEx server)
- **GitHub Actions** runs install → type check → tests → build on every push to `main` and on pull requests that change the server.
 
```bash
cd server
npm test
```
 
---
 
## 🔒 Security
 
- 🔐 Admin login: bcrypt hashing, httpOnly JWT cookie, lockout after failed attempts, one-time hashed reset tokens
- 🚦 Rate limits on login, checkout, order lookup and reviews
- 💳 **No card numbers, security codes or bank account numbers are ever stored**
- 🔑 Secrets only in `.env`, never in the repository
- 🕵️ Anonymous analytics: random visitor cookie, phone numbers masked, bots skipped
- 🌐 HTTPS required in production
 
---
 
## 🗺️ Roadmap
 
- [x] **Release 1 backend**: catalog, batches, expiry, COD checkout, order workflow, refunds, reports, tests, CI
- [x] **Reviews and promotions** (brought forward from Release 2)
- [x] **Release 1.5**: PostEx API (booking, tracking, COD payment matching)
- [x] **Admin panel**: every admin feature has a screen
- [ ] **Storefront**: home, category, product, cart, checkout, order tracking, reviews ← *in progress next*
- [ ] Error monitoring and daily backups with a tested restore
- [ ] 🚀 **Launch**
- [ ] **Release 2**: customer accounts, welcome discount, Member Deals, bundles and gift boxes, SEO, Meta Pixel and catalog feed, blog, CSV import/export, opt-in cart reminders
- [ ] **Release 3**: automated WhatsApp, online payments, TCS / Leopards APIs, Facebook and Instagram post scheduler, loyalty offers
 
---
 
## 📚 Documentation
 
| Document | Contents |
|---|---|
| 📋 Requirements Specification v1.10 | What the store must do, business rules, release plan |
| 🏗️ System Design, Release 1 (Parts 1–3) | Architecture, database (25 collections), key workflows |
| 📊 Build Status & Gap Analysis | What's done, what's left, open decisions |
| 🎨 `client/README.md` | Client scripts, folders and conventions |
 
---
 
<div align="center">
 
### 👨‍💻 Developer
 
**Muhammad Hashir (HASH)**: Full-stack developer (MERN · React Native)
 
[![GitHub](https://img.shields.io/badge/GitHub-Hash--devinfo-181717?style=for-the-badge&logo=github)](https://github.com/Hash-devinfo)
 
<br/>
 
*Built with care for natural products from the north of Pakistan 🏔️*
 
<sub>© 2026 Himalayan Supreme. Private project. All rights reserved.</sub>
 
</div>
 