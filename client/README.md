# Himalayan Supreme — client

The web front end for the Himalayan Supreme store: the customer storefront and the
admin dashboard (both done for Release 1).

Built with React 19, Vite 8, TypeScript, Tailwind CSS v4, React Router, TanStack Query,
lucide-react icons and Recharts.

## Run it

You need Node.js 20 or newer and the server running on `http://localhost:5000`
(see `server/` and the root README).

```bash
cd client
npm install
npm run dev        # http://localhost:5173
```

The dev server forwards every `/api` request to `http://localhost:5000` (see
`vite.config.ts`). The client needs no `.env` file and holds no secrets.

The store is at `http://localhost:5173`. Open `http://localhost:5173/admin` and sign in with the admin account made on the
server (`npm run create-admin` in `server/`).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run lint` | ESLint |
| `npm run build` | Type check (`tsc -b`) and production build into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |

Before every commit: `npm run lint && npm run build`.

## Folders

```
src/
  api/          one file per server area: types + request functions (client.ts is the fetch wrapper)
  components/   shared UI (ui/: Modal, Badge, FormAlert, Pagination, Toaster, Skeleton …)
  features/     admin/<area>/ and storefront/<area>/: query hooks, panels, dialogs and helpers
  hooks/        shared hooks (useUrlSearch keeps list searches in the URL; usePageViews counts store visits)
  layouts/      page shells
  lib/          small helpers (toast store, formatting, anonymous analytics)
  pages/        routed screens: pages/storefront/* and pages/admin/* (admin lazy-loaded)
  types/        shared types
  router.tsx    routes (the admin app is loaded on demand)
```

Conventions:

- Data comes through TanStack Query hooks in `features/admin/<area>/queries.ts`;
  mutations invalidate the matching query keys.
- Files that export React components export only components. Helpers and constants go
  in a separate `.ts` file (ESLint `react-refresh` rule).
- Success messages use `toast.success(...)`; form errors use `<FormAlert>`.
- Colours and buttons come from the theme tokens in `index.css`
  (`canvas`, `surface`, `ink`, `muted`, `line`, `sage`, `danger`, `warning`;
  `.btn-primary`, `.btn-secondary`, `.input-field`, `.card`).

## Storefront pages

| Address | Page |
|---|---|
| `/` | Home: banner, trust strip, category tiles, featured, best sellers, about, questions (from Admin → Home page) |
| `/shop`, `/category/:slug`, `/search?q=` | Product lists with filters (price, size, in stock) and sorting |
| `/products/:slug` | Product page: photos, sizes with own price and stock, batch and best-before, details, certificates (view only), reviews, related |
| `/cart` | Cart: quantities, discount code, free-delivery progress |
| `/checkout` | Guest cash-on-delivery checkout: details, city search, delivery charge and estimate, policy links |
| `/order/placed` | Order number and next steps |
| `/track-order` | Order status by order number + phone; cancellation request |
| `/review` | Reviews for a delivered order (review link, or order number + phone) |
| `/policies/:slug` | Refund, privacy, delivery, terms, review rules (with a draft notice until approved) |

Every section that has no content yet is hidden: nothing is invented for the business.

## Admin sections

| Group | Screens |
|---|---|
| Overview | Dashboard (sales, stock, expiry and certificate alerts) |
| Sales | Orders (incl. manual order, calls, packing, batches, shipping, invoice, packing slip), Customers, Refunds, COD to collect, Reviews, Promotions |
| Catalog | Products (sizes, photos), Categories, Inventory (batches, stock moves, alerts, daily stock check), Certificates |
| Insights | Reports (with export), Activity log |
| Store | Home page content, Delivery charges, PostEx, Notifications (templates, preview, failed sends), Policy pages, Settings (store details, logo, rules) |

## Not in the client

- Secrets and API keys live only in `server/.env`.
- Policy wording, store contact details and notification wording are placeholders
  until the business provides them (edit them in the admin).
