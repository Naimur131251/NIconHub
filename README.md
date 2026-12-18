<div align="center">

<img src="public/og.png" alt="NIconHub — Every icon. One hub." width="100%" />

# NIconHub

**Every icon. One hub.**

An all-in-one open-source icon search engine, SVG creator, and community gallery. Search ~592,000 icons across 289+ libraries, customize colors and sizes on the fly, design your own icons from scratch, and export production-ready code.

[![Live Demo](https://img.shields.io/badge/Live_Demo-niconhub.vercel.app-8b5cf6?style=for-the-badge)](https://niconhub.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com)
[![npm](https://img.shields.io/npm/v/niconhub?style=for-the-badge&color=22c55e&label=npm%20niconhub)](https://www.npmjs.com/package/niconhub)
[![VS Code Extension](https://img.shields.io/visual-studio-marketplace/v/naimur-rahman.niconhub-intellisense?style=for-the-badge&color=8b5cf6&label=VS%20Code%20Extension)](https://marketplace.visualstudio.com/items?itemName=naimur-rahman.niconhub-intellisense)

[Live Website](https://niconhub.vercel.app) • [Features](#-key-features) • [Quick Start](#-quick-start) • [Tech Stack](#-tech-stack--architecture) • [Deployment](#-deployment)

</div>

---

## 🌟 What is NIconHub?

Finding the right icon usually means jumping between dozens of websites, checking different licenses, and manually editing SVG code. **NIconHub** brings every major icon library into a single, fast, developer-friendly workspace.

Whether you are a **developer** needing clean React/JSX components or a **designer** looking for transparent 512px PNGs, NIconHub lets you search, customize, create, and export in seconds — with zero setup required for guests.

---

## ✨ Key Features

### 🔍 Unified Icon Search Engine
* **Massive Catalog:** Search **~592,000 icons** across **289 open-source libraries** (Lucide, Material Design, Tabler, Heroicons, Phosphor, Font Awesome, Remix Icon, Carbon, and more).
* **Smart Filtering:** Filter results by specific icon library or visual style (`Outline`, `Filled`, `Duotone`, `Regular`).
* **License Transparency:** Every icon clearly displays its license (`Free`, `Attribution Required`, etc.), author details, and a direct **Info / Source** link to the original repository.
* **Shareable Pages:** Dedicated SEO-friendly pages (`/icon/[library]/[name]`) with live previews and related icon suggestions.

### 🎨 Live Customization & Instant Export
* **On-the-Fly Styling:** Adjust icon colors (presets or custom hex) and preview sizes before exporting.
* **Developer-Ready Output:** One-click **Copy SVG** or **Copy JSX / React Component**.
* **Design-Ready Downloads:** Download crisp **SVG** files or transparent **512px PNG** images directly from your browser.

### 🛠️ Built-in Icon Creator (`/create`)
A full-page, Penpot-style design workspace — no header, no footer, just the canvas and your tools.
* **Blank Canvas, Drag-Drawn Boards:** Start from a completely blank canvas and drag to draw one or more **boards**, exactly like Penpot. Shapes, text, and freehand **Pen** strokes are all drag-drawn too — nothing is click-inserted.
* **Nested Layers:** Elements drawn inside a board become its children in the layers tree (expand/collapse, rename, show/hide, lock, reorder). Drag an element to another board and it re-parents automatically; boards clip their overflow.
* **Image Import for Tracing:** Drop, paste, or pick a PNG/JPG/SVG/WebP image, lower its opacity, lock it, and design your icon right over it. Imported reference images are **excluded from export by default** (toggle to include them).
* **Figma-Style Number Scrubbing:** Drag horizontally on any number field — width, height, position, rotation, opacity — to change its value, with the cursor visible across the whole page. Click to type an exact value instead.
* **Collapsible Design Panel:** Penpot-ordered sections — Layout, Constraints, Typography, Fill, Stroke, Shadow, Blur, Export — that expand and collapse smoothly. Fill/stroke/shadow hex fields are fully editable, with a custom color picker (gradient, hue slider, presets).
* **Templates, History & Export:** Kickstart a design from built-in templates, undo/redo freely, then export **SVG / PNG**, **Copy SVG / JSX**, save your design, or publish it straight to the Community Gallery.

### ♥ My Collection & Batch Exports (`/collection`)
* **Bookmark Favorites:** Save icons while browsing and keep them organized alongside your custom creator designs.
* **Bulk Export:** Export your entire collection at once as a **ZIP archive**, a single **SVG Sprite** (`<symbol>`), or a **JSON Manifest**.

### 👤 Accounts & Cloud Sync
* **Guest-First Experience:** Everything works out of the box using browser `localStorage` — no sign-up required.
* **Email or Google Sign-In:** Create a free account with email & password, or one-click **Continue with Google** (powered by **Better Auth** & **MongoDB**).
* **Cross-Device Sync:** Your local favorites and designs automatically merge and sync across devices once you sign in.

### 🌍 Community Gallery (`/community`)
* **Publish Your Work:** Share your custom-made icons with the world under **CC0** (Public Domain) or **CC BY 4.0** (Attribution) licenses.
* **Discover & Engage:** Search, sort (`Newest`, `Most Liked`, `Most Downloaded`), like, and download community-contributed icons.
* **Use Anywhere:** Every community icon gets a **Copy NIcon** button — one line (`<NIcon name="community:<id>" size={24} />`) drops it into any React project using the [`niconhub`](https://www.npmjs.com/package/niconhub) package.

---

## 💻 How to Use Exported Icons

<details>
<summary><b>1. React / Next.js (Copy JSX)</b></summary>

Click any icon, select **Copy JSX**, and paste it directly into your codebase:

```tsx
export function HomeIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} {...props}>
      <path d="..." fill="currentColor" />
    </svg>
  );
}

// Usage with Tailwind CSS:
// <HomeIcon className="w-6 h-6 text-violet-500" />
```

</details>

<details>
<summary><b>2. Plain HTML / CSS (Copy or Download SVG)</b></summary>

Paste the inline SVG directly or reference the downloaded file:

```html
<img src="/icons/home.svg" alt="Home" width="24" height="24" />
```

</details>

<details>
<summary><b>3. Figma, Canva & Presentations (Download PNG)</b></summary>

Download any icon as a high-resolution **512×512px transparent PNG** ready to drag and drop into any design tool or slide deck.

</details>

---

## 🧱 Tech Stack & Architecture

| Category | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router) & React 19 | Server-rendered pages, API routes, and interactive UI |
| **Language** | TypeScript | End-to-end type safety |
| **Styling** | Tailwind CSS 4 | Responsive dark developer-tool aesthetic |
| **Authentication** | Better Auth | Email & password + Google sign-in sessions |
| **Database** | MongoDB | Cloud sync for user favorites, designs, and community gallery |
| **Icon Engine** | Iconify API + jsDelivr CDN | Resilient SVG proxying with caching, retries, and CDN fallback |
| **Packaging** | JSZip | Client-side ZIP bundle generation for collections |

> **Built-in Reliability:** Icon previews are served through NIconHub's `/api/svg` proxy featuring in-memory caching, request queuing, and an automatic jsDelivr (`@iconify-json/*`) fallback — ensuring icons load smoothly even on restricted networks.

---

## 🚀 Quick Start

### Prerequisites
* **Node.js 20+** and **npm**
* *(Optional)* A free **MongoDB Atlas** cluster — only required if you want user accounts, cloud sync, and the community gallery. Without it, the app runs seamlessly in **guest-only mode**.

### Local Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Naimur131251/niconhub.git
   cd niconhub
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables *(Optional for Guest Mode)*:**
   Copy `.env.example` to `.env.local` and add your credentials:
   ```env
   # MongoDB connection string (database name: niconhub_db)
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/niconhub_db?retryWrites=true&w=majority

   # Generate secret via: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   BETTER_AUTH_SECRET=<your-generated-secret>

   # Application URLs
   BETTER_AUTH_URL=http://localhost:3000
   NEXT_PUBLIC_SITE_URL=http://localhost:3000

   # (Optional) Google sign-in — create an OAuth client in Google Cloud Console
   # Redirect URI: http://localhost:3000/api/auth/callback/google
   GOOGLE_CLIENT_ID=<your-google-client-id>
   GOOGLE_CLIENT_SECRET=<your-google-client-secret>
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Visit **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 📁 Project Structure

```text
public/
└── og.png                     # Social / link-preview banner (1200×630)
src/
├── app/
│   ├── page.tsx               # Home — unified icon search & explorer
│   ├── collections/           # Browse all 289+ icon libraries
│   ├── icon/[prefix]/[name]/  # Shareable individual icon detail pages
│   ├── create/                # Interactive SVG Icon Creator studio
│   ├── collection/            # Saved favorites, custom designs & bulk export
│   ├── community/             # Community-published icon gallery
│   ├── login/ · register/     # Authentication pages
│   ├── about/ · licenses/ · privacy/ · terms/
│   └── api/                   # Search, SVG proxy, auth, sync & community endpoints
├── components/                # Modular UI, Creator canvas & Community components
└── lib/                       # Iconify helpers, export engines, DB & auth setup
```

---

## ☁️ Deployment

NIconHub is optimized for **Vercel** (works smoothly on the free tier) and is live at **[niconhub.vercel.app](https://niconhub.vercel.app)**. Check out [`DEPLOY.md`](./DEPLOY.md) for a complete walkthrough.

1. Push your repository to GitHub.
2. Import the project into [Vercel](https://vercel.com).
3. Add your `MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `NEXT_PUBLIC_SITE_URL` in Vercel's Environment Variables settings (plus `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` if you want Google sign-in).
4. Click **Deploy**.

---

## 🧩 Use NIconHub in Your Project

NIconHub is not just a website — it comes with tools for your whole workflow:

### 📦 npm Package — `niconhub`

Use any of the ~592,000 icons in React with a single component:

```bash
npm install niconhub
```

```tsx
import { NIcon } from "niconhub";

<NIcon name="lucide:home" size={24} />
<NIcon name="mdi:heart" size={32} color="#e11d48" />
```

👉 [npmjs.com/package/niconhub](https://www.npmjs.com/package/niconhub)

### 🧩 VS Code Extension — NIconHub IntelliSense

Search and insert icons without leaving VS Code — live suggestions with previews as you type, auto-import, favorites, and a visual sidebar browser.

```tsx
<NIcon name="ho" />   {/* suggestions appear: lucide:home, mdi:home, tabler:home... */}
nicon:heart           {/* shortcut mode anywhere in JSX */}
```

👉 [Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=naimur-rahman.niconhub-intellisense) · [GitHub](https://github.com/Naimur131251/NIconHub-IntelliSense)

---

## ⚖️ Licenses & Attribution

* **Third-Party Libraries:** All indexed icons belong to their respective creators and open-source libraries. Always verify the license badge displayed on each icon card before commercial use.
* **Premium Icons:** Paid icons from other sites are never redistributed here — at most they are previewed with metadata and a link to the original source.
* **Community Icons:** User-submitted icons are published under **CC0** or **CC BY 4.0** licenses. Built-in reporting automatically hides flagged submissions after 5 reports.

---

## 🗺️ Roadmap

- [ ] **Premium Icon Previews** — Metadata and source links for commercial icon packs.
- [ ] **Auth Enhancements** — Email verification and password reset flows.
- [ ] **Admin Moderation** — Dedicated review queue for reported community submissions.
- [ ] **More Export Formats** — Vue components and downloadable icon fonts (`.woff2` / `.ttf`).
- [ ] **Figma Plugin** — Search and insert NIconHub icons directly inside Figma.

---

<div align="center">

**NIconHub** — *Every icon. One hub.*

Designed & built by **MD Naimur Rahman**

</div>
