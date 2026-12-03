# Secret Santa (Family)

Zero-cost family Secret Santa app with wishlists, budget reminders, locked draws, in-app + email notifications, and Gemini gift ideas.

## Features

- Create a family event with budget + optional deadline
- Private invite links per person (no passwords)
- Wishlists with optional links/notes
- Exclusion rules (e.g. partners don’t draw each other)
- Fair draw + lock
- In-app activity feed
- Email notifications when configured (wishlist updates, gift bought, draw locked)
- **Gemini** gift ideas for your recipient

## Quick start (local)

```bash
npm install
cp .env.example .env
```

Add your free Gemini key from [Google AI Studio](https://aistudio.google.com/apikey):

```env
GEMINI_API_KEY=your_key_here
```

```bash
npm run dev
```

Open the URL Vite prints, create an event, then open participant links **in the same browser** (data is stored locally until Supabase is connected).

## Optional: email notifications

1. Create a free [Resend](https://resend.com) account
2. Add to `.env`:

```env
RESEND_API_KEY=re_xxx
NOTIFY_FROM_EMAIL=Secret Santa <onboarding@resend.dev>
```

Without this key, notifications still appear in the in-app activity feed; emails are skipped.

## Optional: sync across family phones (Supabase free)

1. Create a free project at [supabase.com](https://supabase.com)
2. In **SQL Editor**, run [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql)
3. Add to `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

4. Restart `npm run dev`

Everyone can then use their invite links on any device.

## Deploy (Cloudflare Pages — free)

1. Push this repo to GitHub
2. Create a Cloudflare Pages project from the repo
3. Build command: `npm run build`
4. Output directory: `dist`
5. Set secrets / env vars:
   - `GEMINI_API_KEY` (required for ideas)
   - `RESEND_API_KEY` / `NOTIFY_FROM_EMAIL` (optional)
   - `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (optional but recommended for multi-device)

Pages Functions in `functions/api/` power `/api/suggest-gifts` and `/api/notify` in production.

## Scripts

| Command        | Purpose              |
| -------------- | -------------------- |
| `npm run dev`  | Local app + API      |
| `npm run build`| Production build     |
| `npm run preview` | Preview build     |

## Privacy note

Invite tokens are long and unguessable. With Supabase enabled, anyone who has a token can load that event document — fine for a trusted family circle, not a public multi-tenant product.
