# NIconHub

**Every icon. One hub.**

NIconHub is an icon search-engine website: search an icon name and see
matching and related icons from all major open icon libraries in one place —
each with its category, license condition, and an info button that links to
the original source.

Built by **MD Naimur Rahman** (N = Naimur + Icon + Hub).

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000

Production build:

```bash
npm run build
npm run start
```

No environment variables, database, or API keys are needed to run the site
as a guest. Icon data comes from the public
[Iconify API](https://iconify.design/docs/api/) through this app's own API
routes (`/api/search`, `/api/collections`, `/api/collection`, `/api/svg`),
with caching. Accounts + cloud sync (Phase 4) need a MongoDB database —
see the Phase 4 setup below; without it the site runs guest-only.

## Stack

- Next.js (App Router, `src/` directory) + TypeScript
- Tailwind CSS v4
- Iconify public API as the icon data source

## MVP scope (this version)

- **Search** — search-as-you-type with debounce, popular search chips, and a
  curated popular-icons home view so the page is never empty.
- **Filters** — by library/source and by style (outline / filled / duotone /
  regular, detected from icon names).
- **Icon detail** — large preview, library, category, author, license badge
  (Free / Attribution required / license title), license link, and an
  **Info / Source** button to the original icon page.
- **Customize & export** — color picker (presets + custom) and size slider;
  Copy SVG, Copy JSX/React component, Download SVG, Download PNG (512px,
  rendered in the browser).
- **Libraries page** — every icon library with author, category, icon count,
  license, and sample icons; click one to browse/search inside it.
- Dark developer-tool design, responsive, loading skeletons, empty and error
  states.

Icons belong to their original authors/libraries. NIconHub shows each
library's license condition and links to the source; always follow the
license shown before using an icon.

## Phase 2 — Icon Creator (`/create`)

Everyone can create and customize their own unique icon:

- **Canvas** — 100×100 SVG artboard with toggleable grid, transparent
  (checkerboard) or colored background, and 16/24/32/48px small-size
  readability previews.
- **Elements** — circle, ellipse, rectangle, rounded rectangle, triangle,
  line, star, heart, hexagon, diamond, arrow, text/letter, plus a freehand
  **pen** (mouse or touch) for drawing your own shapes.
- **Editing** — click to select, drag to move; width/height, rotation,
  opacity, position, fill and stroke colors (presets + custom), stroke
  width, corner radius, font size/weight for text; duplicate, delete,
  bring forward / send backward, and a layers panel (select / hide / delete).
- **Templates** — app icon + letter, heart badge, star badge, ring + arrow,
  sun; plus a 🎲 Remix button for a random starter.
- **History** — undo/redo (buttons and Ctrl+Z / Ctrl+Shift+Z), clear canvas
  with confirmation.
- **Export** — Download SVG, Download PNG (512px, transparency preserved),
  Copy SVG code, Copy JSX/React component; the icon name sets the filename
  and component name.
- **Save locally** — named designs saved in the browser's localStorage
  (save / load / delete); no account or database yet.


## Phase 3 — My Collection, exports, load more, shareable icon pages

Still no account/database — everything is stored in the browser:

- **Favorites** — heart toggle on every icon card and in the detail modal;
  saved to localStorage with a live count badge in the header.
- **My Collection (`/collection`)** — saved icons with library/license,
  filter by text or library, remove one or clear all, click for the same
  detail modal. Below it, **My created icons**: designs saved in the creator,
  with thumbnail, open-in-creator, SVG/PNG download, and delete.
- **Collection export** — download the whole collection as an **SVG sprite**
  (`<symbol>` per icon + usage comment), a **ZIP** of individual SVGs
  (jszip), or a **JSON manifest** (name, library, category, author, license,
  source URL). Progress is shown; icons that fail to fetch are reported.
- **Load more** — search reveals results in pages and goes beyond Iconify's
  128-result search cap by searching library batches and merging new icons;
  library browsing pages through the full library (240 at a time).
- **Shareable icon page (`/icon/[prefix]/[name]`)** — server-rendered page
  per icon with large preview, license badge, info/source button,
  customize + copy/download, related icons, and proper title/description/
  OpenGraph metadata. The modal has **Share link** (Web Share API or copy)
  and **Open page**. Unknown icons get a friendly 404.

## Phase 4 — Accounts & cloud sync

Email + password accounts (Better Auth) with MongoDB storage. Guests keep
the full experience; signing in syncs **favorites** and **creator designs**
across devices:

- **Pages** — `/login`, `/register` (name/email/password, validation, error
  states, redirect back via `?next=`). Header shows Login/Register for
  guests, your name + Logout when signed in.
- **Merge on login** — browser-saved favorites/designs are merged with the
  account's (union; newer copy wins per item), so nothing is lost. After
  that, changes debounce-save to the server; localStorage remains the
  offline cache. My Collection shows the sync status.
- **Sync API** — `GET/PUT /api/me/favorites`, `GET/PUT /api/me/designs`
  (session required; user id comes from the session only). Payloads are
  validated and capped (1,000 favorites, 200 designs, 200 elements/design,
  2 MB body).
- **Graceful degradation** — without the env vars below, the site builds
  and runs guest-only; auth pages explain accounts are not configured and
  the API returns 503 instead of crashing.

### Setup (Coder — do this once)

1. **MongoDB Atlas**: create a free cluster at
   [mongodb.com/atlas](https://www.mongodb.com/atlas), add a database user,
   allow your IP (Network Access), and copy the connection string.
   The database name comes from the URI path — use `niconhub_db`:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/niconhub_db?retryWrites=true&w=majority`
   (If the URI has no path, the app defaults to `niconhub_db`.)
2. **Generate a secret**:
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
3. **Create `.env.local`** in the project root (copy `.env.example`):

   ```bash
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/niconhub_db?retryWrites=true&w=majority
   BETTER_AUTH_SECRET=<the generated secret>
   BETTER_AUTH_URL=http://localhost:3000
   ```

   In production set `BETTER_AUTH_URL` to your real domain, and set the
   same three variables in your host's environment settings.
4. Restart `npm run dev`, open `/register`, create your account — your
   browser collection merges into it automatically. Collections created in
   MongoDB: Better Auth's `user`/`session`/`account`/`verification`, plus
   `user_favorites` and `user_designs`.

## Phase 5 — Publish your own icons (Community gallery)

Logged-in users can publish icons they created to a public gallery
(needs the Phase 4 accounts/database setup above; without it the gallery
shows a "not configured yet" empty state and the API returns 503):

- **Publish flow** — 🌍 Publish button in the Creator and on each design in
  My Collection: title, category, tags, description, and license choice —
  **CC0** (free, no credit needed) or **CC BY 4.0** (free with author
  credit). Guests are sent to login first (`?next=` brings them back).
- **Gallery** — `/community`: search, category filter, sort (newest / most
  liked / most downloaded), load-more pagination. Cards show preview,
  title, author, category, license badge, likes and downloads.
- **Detail page** — `/community/[id]`: large preview, author, license and
  what it means (with copyable credit line for CC BY), tags, Download
  SVG/PNG, Copy SVG/JSX, like button, report button, related icons from
  the same category.
- **My published icons** — section in My Collection (signed-in only):
  view, likes/downloads, hidden status, unpublish/delete.
- **API** — `POST/GET /api/community` (`?mine=1` for your own),
  `GET/DELETE /api/community/[id]`, `POST .../like` (toggle),
  `POST .../report`, `POST .../download` (counter). Storage:
  `published_icons` collection. Max 100 published icons per user.
- **Safety** — the stored SVG is always generated on the server from
  validated design elements (shape whitelist, hex-only colors, clamped
  numbers, capped text); client-supplied raw SVG is never accepted or
  rendered. Text fields are stripped of HTML and length-capped. Ownership
  always comes from the session. Reports are one-per-user; at **5 reports**
  an icon is auto-hidden pending review (the owner can still see/delete
  it) until admin moderation exists.

## Phase 6 — Launch-ready polish

No new accounts/keys needed:

- **SEO** — `sitemap.xml` (bounded: main public pages only, not 592k icon
  URLs), `robots.txt` (API/login/collection disallowed), `metadataBase`
  from `NEXT_PUBLIC_SITE_URL`, OpenGraph/Twitter metadata, canonicals, and
  JSON-LD `WebSite` + `SearchAction` on the home page.
- **Pages** — `/about`, `/licenses`, `/privacy`, `/terms` with plain,
  honest text matching actual behavior (localStorage guests, MongoDB
  account data, community license grant, report/takedown). Footer links
  updated; header About now goes to `/about`.
- **UX/a11y** — global error boundary with retry, loading skeletons,
  skip-to-content link, nav aria labels, visible keyboard focus,
  `prefers-reduced-motion` respected.
- **Headers** — `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options`, `Permissions-Policy`, report-only CSP (allows
  Iconify/jsDelivr images), `poweredByHeader` off.
- **Deploy guide** — see [DEPLOY.md](./DEPLOY.md) for Vercel + Atlas +
  domain steps and a post-deploy checklist.

## Next phases

1. **Premium icon previews** — show paid/conditional icons (e.g. from
   commercial libraries) as preview + metadata only, with the info button
   linking to the original site where they can be licensed. No direct
   downloads for paid icons.
2. **Email verification & password reset** (needs an email service), and
   **admin moderation** for reported community icons (review queue,
   un-hide/remove).
3. More export formats (Vue component, icon font) and Bangla/English UI
   toggle.
