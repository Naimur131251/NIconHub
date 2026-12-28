# NIconHub — Cloudflare-এ Live করার Guide

Vercel account paused থাকায় site Cloudflare Workers-এ নেওয়া হচ্ছে।
নতুন live link হবে: **https://niconhub.naimur131251.workers.dev**

## ধাপ ১ — File গুলো বসাও

Zip-এর সব file project-এর একই জায়গায় replace/বসাও (path zip-এর ভেতরেই ঠিক করা আছে):

- `wrangler.jsonc` (নতুন)
- `open-next.config.ts` (নতুন)
- `next.config.ts` (replace)
- `package.json` + `package-lock.json` (replace — Next.js 16.5.1 → 16.5.3, কারণ OpenNext-এর 16.5.2+ লাগে; সাথে `@opennextjs/cloudflare` আর `wrangler` যোগ হয়েছে)
- `.gitignore` (replace)
- `DEPLOY-CLOUDFLARE.md` (এই file)

তারপর local-এ একবার:

```bash
npm install
npm run build
```

Build ঠিক থাকলে GitHub-এ push করে দাও।

## ধাপ ২ — Cloudflare-এ repo import

1. [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create**
2. **Import a repository** → GitHub connect করে **NIconHub** repo বেছে নাও
3. Project name: **`niconhub`** (এটাই link-এর নাম হবে)
4. Build settings:
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx wrangler deploy`
5. Deploy দেওয়ার **আগে** নিচের env গুলো বসাও (Settings → Variables and Secrets), তারপর Deploy

## ধাপ ৩ — Env variables

Vercel-এ যেগুলো ছিল, সেগুলোই Cloudflare-এ বসাতে হবে। শুধু URL দুটো নতুন হবে:

| Name | Value |
| --- | --- |
| `MONGODB_URI` | Vercel-এরটাই (একই) |
| `BETTER_AUTH_SECRET` | Vercel-এরটাই (একই — বদলালে সবাই logout হয়ে যাবে) |
| `BETTER_AUTH_URL` | `https://niconhub.naimur131251.workers.dev` |
| `NEXT_PUBLIC_SITE_URL` | `https://niconhub.naimur131251.workers.dev` |
| `GOOGLE_CLIENT_ID` | Vercel-এরটাই |
| `GOOGLE_CLIENT_SECRET` | Vercel-এরটাই |
| `GEMINI_API_KEY` | Vercel-এরটাই |

Secret গুলো (URI, secret, key) **Secret** type-এ বসাও, plain text-এ না।
`GEMINI_MODEL` বসানো থাকলে সেটাও নিয়ে এসো, না থাকলে লাগবে না।

## ধাপ ৪ — Google login-এর নতুন ঠিকানা যোগ

Google Cloud Console → APIs & Services → Credentials → তোমার OAuth client:

- **Authorized JavaScript origins**-এ যোগ করো:
  `https://niconhub.naimur131251.workers.dev`
- **Authorized redirect URIs**-এ যোগ করো:
  `https://niconhub.naimur131251.workers.dev/api/auth/callback/google`

পুরনো Vercel ঠিকানা দুটো মুছো না — Vercel unpause হলে ওগুলো আবার কাজে লাগবে।
বদল কার্যকর হতে ২–৫ মিনিট লাগতে পারে।

## ধাপ ৫ — Live check

Deploy শেষ হলে এই link গুলো খুলে দেখো:

- https://niconhub.naimur131251.workers.dev — home + icon search
- https://niconhub.naimur131251.workers.dev/create — Icon Creator + ✨ AI Generate
- Login/Register (email + Google দুটোই)
- https://niconhub.naimur131251.workers.dev/community — Community gallery
- https://niconhub.naimur131251.workers.dev/sitemap.xml

এরপর থেকে GitHub-এ push দিলেই Cloudflare নিজে নিজে deploy করবে।

## ⚠️ জানা সীমাবদ্ধতা

1. **npm package (`niconhub`) আর VS Code extension** এখনো পুরনো
   `niconhub.vercel.app` link-এ icon খোঁজে — Vercel paused থাকলে ওগুলোতে
   icon আসবে না। সমাধান দুটো:
   - Vercel unpause হওয়া পর্যন্ত অপেক্ষা (তখন সব আগের মতো চলবে), অথবা
   - Package/extension-এর base URL বদলে workers.dev করে নতুন version publish
     (তখন পুরনো version ব্যবহারকারীদের update করতে হবে)।
2. **Google Search Console** — নতুন link-এর জন্য আলাদা property যোগ করে
   sitemap submit করতে হবে (`https://niconhub.naimur131251.workers.dev/sitemap.xml`)।
   পুরনো property-টা রেখে দাও, Vercel ফিরলে কাজে লাগবে।
3. **README-র live link** এখনো vercel.app দেখায় — চাইলে পরে workers.dev
   দিয়ে update করে নিও।
4. AI Generate Cloudflare-এও চলবে, তবে Gemini ধীর হলে আগের মতোই
   model fallback chain কাজ করবে।
