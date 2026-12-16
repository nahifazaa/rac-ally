# RAC Ally

**Your campus. Your community. Your ally.**

RAC Ally is a mobile-first student welfare, educational accessibility, free resource sharing, community assistance, and campus support Progressive Web App built to complement existing college academic portals without duplicating attendance, marks, fees, timetables, or hostel gate passes.

> **MVP Scope Notice:** This application is a competition MVP. Fictional demonstration reports and preview fixtures are provided for testing. Before institutional production rollout—especially for sensitive student safety workflows—the college must complete independent security review, configure live Supabase authentication, populate verified institutional contacts, and clear demonstration fixtures.

---

## Technology Stack

- **Frontend:** React 19, Vite, Strict TypeScript, Tailwind CSS, React Router, Lucide React
- **Fonts (Locally Bundled):** `@fontsource/playfair-display`, `@fontsource/plus-jakarta-sans`, `@fontsource/jetbrains-mono`
- **Backend (Sole Backend):** Supabase (PostgreSQL, Auth, Private Storage, Row-Level Security, RPC Functions)
- **PWA:** `vite-plugin-pwa` (caches safe static shell assets only; Supabase auth, reports, and private files use `NetworkOnly`)
- **Hosting Target:** Cloudflare Pages + GitHub (no Google AI Studio runtime or Gemini API keys required)

---

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set your Supabase project values:
   ```env
   VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
   VITE_SUPABASE_PUBLISHABLE_KEY="your-supabase-publishable-or-anon-key"
   ```
   *(If `.env` is not configured, the application displays an honest preview banner and runs locally with fictional competition fixtures.)*
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Run unit tests and production build:
   ```bash
   npx --yes tsx --test src/utils/*.test.ts
   npm run lint
   npm run build
   ```

---

## Supabase Database Setup

1. Create a new Supabase project owned by the college's institutional organization.
2. Execute `supabase/migrations/001_initial_schema.sql` in the Supabase SQL Editor (or via Supabase CLI `supabase db push`).
3. *(Optional for competition / staging only)* Execute `supabase/seed/002_demo_fixtures.sql` to populate initial departments and unconfigured contact placeholders.
4. Create campus accounts in **Supabase Dashboard → Authentication** (or via a protected server-side Admin script using `SUPABASE_SERVICE_ROLE_KEY`, never in frontend code), then insert corresponding rows in `public.profiles` and `public.user_roles`:
   - `student`
   - `faculty` (requires `profiles.is_verified_faculty = true` for direct Vault publishing & gold verification)
   - `admin`
   - `welfare_officer` (exclusively authorized for Safe Campus sensitive reports)

---

## Storage & Production Hardening Requirements

Before live college rollout:
- **Private Storage Buckets:** `vault-documents` (PDF only, 15 MB max) and `commons-images` (JPEG/PNG/WebP, 5 MB max) are created private by default.
- **Server-Side File Validation & Malware Scanning:** Client MIME/extension checks and Supabase bucket restrictions must be paired in production with a server-side/Edge Function file-signature (magic-byte) validator and automated antivirus/malware scanning (e.g., ClamAV worker) before releasing uploaded files for download.
- **Public Self-Registration:** Keep public sign-ups disabled or restricted to verified college domains in Supabase Auth settings; privileged roles (`faculty`, `admin`, `welfare_officer`) must only be granted by authorized college personnel.

---

## Deploying Independently to Cloudflare Pages

1. Push this repository to the college's GitHub organization.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select the repository.
3. Configure build settings:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Add Environment Variables in Cloudflare Pages (for both Production and Preview):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. Add a `_redirects` rule or Cloudflare SPA fallback (`/* /index.html 200`) if deep-linking routes directly.
