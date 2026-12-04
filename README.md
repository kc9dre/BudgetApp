# LedgerFlow — Cross-Platform Budget, Meal & Inventory App

A responsive **mobile & desktop PWA** (and Capacitor-ready native app) built with React, TypeScript, and Vite for importing bank/credit card CSV transactions, tracking shared budgets, planning weekly meals, and managing pantry/fridge/freezer inventory.

## Running Locally (Desktop & Mobile on Same Wi-Fi)

```bash
npm install
npm run dev
```

Vite is configured with `host: true`, so it prints both a `Local` URL and a `Network` URL (e.g., `http://192.168.x.x:5173`). Open the **Network** URL on your phone's browser to use it immediately on mobile.

### Install on Mobile as an App (PWA)
- **iPhone / iPad (Safari)**: Open the app URL → tap **Share** → **Add to Home Screen**.
- **Android (Chrome)**: Open the app URL → tap **⋮ Menu** → **Install app** (or **Add to Home screen**).

> **Tip for Multi-Device Use**: For permanent mobile access outside your home Wi-Fi (and HTTPS required for full PWA offline caching), deploy `dist/` to a static host like Vercel, Netlify, or Cloudflare Pages, and connect Supabase Cloud Sync.

## Optional: Native iOS / Android Build with Capacitor

If you want a native `.apk` / `.ipa` app-store wrapper:

```bash
npm run build
npm install @capacitor/core @capacitor/cli
npx cap add android   # or: npx cap add ios
npx cap sync
npx cap open android  # or: npx cap open ios
```

## Enable Multi-User Cloud Sync (Supabase)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/schema.sql`.
3. Open **Team & Sync** in the app (or copy `.env.example` to `.env`), enter your **Project URL** and **Anon Key**, and sign in or create an account.
