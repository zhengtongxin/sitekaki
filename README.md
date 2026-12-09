# SiteKaki

A bilingual (English / 中文) website builder for small businesses in Singapore and
Malaysia, and for individuals who want a personal site (profile, CV, portfolio).
Owners edit a live preview, publish to their own subdomain, and get an enquiry
inbox and a per-site chat assistant. No coding needed.

## Features

### Editor

- **Preview.** True desktop preview (laid out at desktop width, then scaled) and phone preview, EN / 中文 toggle.
- **Phone editing layout.** Bottom tab bar (Page, Add, Edit, AI) under 768 px.
- **Add and arrange.** Drag in from Sections, "+" insert points between sections, empty-page start, move, duplicate, remove. Up to 60 sections per page.
- **Inline text editing.** Click text on the preview to edit it (off on phones, while dragging, and while history is locked).
- **Undo / redo.** 50 steps; rapid typing merges into one step.
- **Autosave.** 700 ms after the last edit; retries on network, 429 and 5xx errors (2 s, 5 s, 15 s, then every 30 s) and when the browser comes back online.
- **Style options.** Brand colour, light/dark site, font (sans, serif, rounded), corners (sharp, soft, round), hero style (wash, solid, plain).
- **Industry templates.** 8 starters (café, tuition, salon, studio, home services, clinic, freelancer, wedding). Facts only the owner knows are left in [brackets] so the publish check flags them.
- **AI builder.** Draft a site from a description; the copilot edits on request; rewrite one section's wording.
- **Publish check.** Rule-based check (must-fix and should-fix items: no contact route, sample text, missing translations, blank prices or photos) plus an AI review.
- **Photos.** Upload (or paste a link) on every image field, plus a picker of the site's earlier uploads. See Photo upload.
- **Help.** "?" opens help and keyboard shortcuts; first-run tips show once per device.
- **Share panel.** Live link, copy, and a QR code (generated in-house, `lib/qr.ts`).
- **Draft preview.** Full-page preview of the draft at `/builder/<slug>/preview`; the enquiry form validates but sends nothing, and the chat answers from the draft without saving questions.

### Published sites

- Bilingual (`?lang=zh`), language switch in the header, mobile nav, scroll-spy navigation.
- Gallery lightbox; chat panel, lightbox and QR zoom load on demand.
- **Open-now badge** on the hours section. Never guesses: any hours row it cannot read with certainty (see `lib/hours.ts`), a weekday with no row, or a weekday with two rows means no badge.
- Timetable, locations, payment (PayNow), FAQ, offer, trust, links and personal sections (experience, projects, posts, skills).
- Enquiry form with validation and per-visitor limits.
- Chat assistant: answer-only, from the site's own content (see The AI assistant).
- Generated share card per language (`/s/<slug>/opengraph-image/en|zh`).
- SEO: titles, canonical and hreflang, Open Graph, JSON-LD, `sitemap.xml` (non-demo sites), `robots.txt`.
- Print styles (plain black on white, no floating UI, folds open).

### Owner pages

- **Dashboard.** Readiness checklist per site (contact route, no sample text, both languages, assistant notes or details filled, published), create (AI, modules, template, demo), duplicate, delete. Limit: 10 sites per owner.
- **Enquiries.** List, CSV export, AI reply drafts (nothing is sent), delete.
- **Chat questions.** Visitor questions, unanswered ones flagged as gaps.
- **Dark theme.** System / Light / Dark toggle on owner screens only (`sk-theme` in localStorage, applied before first paint). Published sites never pick it up.
- **Accounts.** Sign-up, sign-in, password reset (Supabase Auth). Interface language toggle (EN / 中文).

### Accessibility approach

Skip link, visible focus rings, `aria-current` and `aria-pressed` states, native `<dialog>` for modals (focus trap, Escape), keyboard drag and move shortcuts, `prefers-reduced-motion` respected, print styles, fixed site wording written for both languages.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev
```

Open http://localhost:3000 and create an account. Locally each published site
is served at `http://<name>.localhost:3000` (and at `/s/<name>`).

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. Also feeds the CSP `connect-src`. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key (safe to expose). |
| `SERVER_TOKEN` | Production only | 32+ character secret. Production refuses visitor writes (enquiries, chat logs) without it. |
| `ROOT_DOMAIN` | No | Server-side root domain for `<slug>.<root>` routing. |
| `NEXT_PUBLIC_ROOT_DOMAIN` | No | Same domain, for the browser. Set both. |
| `CHAT_MODEL` | No | AI Gateway model ID (default `openai/gpt-oss-120b`). Used by the chat assistant and all owner AI actions. |
| `VERCEL_PROJECT_PRODUCTION_URL` | Automatic | Set by Vercel. Used for site links when no root domain is set. Do not set by hand. |
| `PORT` | No | Local dev port used when building `localhost` links (default 3000). |

`npm test` needs none of these.

## URLs

With `ROOT_DOMAIN` set, sites live at `https://<slug>.<root>/` (Chinese: `?lang=zh`).
Without it, sites are served at `/s/<slug>` on the app's own domain. Resolution
order is in `lib/siteUrl.ts`.

## How it fits together

| Path | What it is |
|---|---|
| `app/page.tsx`, `app/login`, `app/reset`, `app/auth` | Landing/dashboard, sign-in, password reset, auth callback and sign-out. |
| `app/builder/[slug]` | Editor, plus `/enquiries`, `/chats` and `/preview` (draft preview). |
| `app/s/[slug]` | Published site, its share card (`opengraph-image.tsx`) and 404. |
| `app/api/sites` | Create/duplicate sites; `[slug]` save, publish, ai, check, copilot, chat, images, leads (list, export, reply, delete). |
| `app/api/auth/password` | Password change after a reset link (checks a fresh recovery session). |
| `app/sitemap.ts`, `app/robots.ts` | SEO files, served from the platform domain. |
| `proxy.ts` | Rewrites `<slug>.<root>` to `/s/<slug>`; keeps the owner session fresh. |
| `components/builder/` | Editor modules: `Builder` (state), `Canvas`, `Palette`, `InsertMenu`, `Inspector`, `SidePanel`, `TopBar`, `MobileNavBar`, `InlineText`, `ImageField`, `StylePicker`, `Copilot`, `PublishCheck`, `HelpDialog`, `FirstRunTips`, chatbot panel; hooks `useAutosave`, `useHistory`, `usePreviewScale`, `useBuilderLayout`, `useSectionOps`; pure `docOps.ts`; `strings.ts`. |
| `components/site/` | Published-site UI. `Blocks.tsx` renders every section (used by the editor and the live page). Also `ChatWidget`/`ChatPanel`, `LeadForm`, `Lightbox`, `MobileNav`, `NavSpy`, `OpenNow`, `QrZoom`. |
| `components/*.tsx` | Owner screens: `DashboardView`, `EnquiriesView`, `ChatsView`, `CreateSiteForm`, `TemplatePicker`, `SharePanel`, `ThemeToggle`, `UiLangToggle`, `Icon`. |
| `lib/blocks.ts` | Section registry: fields, defaults, `MODULES`, `PAGE_ORDER`, `COMING_SOON`. The inspector is generated from it. |
| `lib/types.ts` | `BlockType`, `SiteDoc`, `Theme`, `pick()`. |
| `lib/store.ts` | All database access (Supabase), the `SERVER_TOKEN` gate. |
| `lib/templates.ts` | The 8 industry starter templates. |
| `lib/seed.ts` | Blank, module-based and demo starter documents. |
| `lib/hours.ts` | Opening-hours parser and open-now logic (see limitations). |
| `lib/images.ts` | Photo upload rules: limits, file-signature sniffing, storage paths, in-use tracking. |
| `lib/qr.ts` | Dependency-free QR generator (byte mode, level M, versions 1 to 14). |
| `lib/visible.ts` | `visibleDoc()`: the doc as visitors see it, without hidden sections. Used by the site page, share card, chat knowledge and publish check. |
| `lib/siteUrl.ts` | Public addresses of the platform and each site; JSON-LD. |
| `lib/history.ts` | Undo/redo stacks. |
| `lib/check.ts`, `lib/siteHealth.ts` | Publish-check rules; dashboard readiness checklist. |
| `lib/ai.ts`, `lib/copilot.ts`, `lib/review.ts`, `lib/replyDraft.ts` | Owner AI: first draft and section rewrite, copilot ops, publish review, enquiry reply drafts. |
| `lib/knowledge.ts`, `lib/chat.ts`, `lib/chatReply.ts`, `lib/chatUi.ts`, `lib/linkify.ts` | Visitor assistant. |
| `lib/ogCard.ts`, `lib/ogCardView.tsx` | Share card content and layout. |
| `lib/validate.ts`, `lib/sanitize.ts`, `lib/rateLimit.ts` | Doc validation, field sanitising, in-memory burst limit and same-origin check. |
| `lib/ui.ts`, `lib/siteText.ts` | Owner-app and published-site wording (see Strings). |
| `supabase/migrations/` | Tables, access rules, functions. |

### CSS

| File | Loaded by |
|---|---|
| `app/base.css` | Root layout; everything. Tiny shared base; each `var()` has a light fallback. |
| `app/site.css` | Published pages via `app/s/[slug]/layout.tsx`; also loaded by owner layouts (the editor preview needs it). |
| `app/globals.css`, `app/status.css` | Owner layouts only (`app/page.tsx`, login, reset, builder). Owner theme tokens and dark theme live in `globals.css`. |
| Feature CSS (`dash`, `owner`, `inspector`, `builder-mobile`, ...) | Imported by the component that needs it. |
| `app/_owner/` | Boundary pages (not-found, error, global-error) load owner CSS through `OwnerStyles` (next/dynamic) so it never ships to published sites. `theme.tsx` applies the stored theme before paint. |

Rules that follow:

- Published-site CSS is scoped under `.site` and sizes layout with `@container` (the `.site` box), never viewport `@media`, so the editor's phone preview is honest. `@media` is only for `prefers-reduced-motion` and print.
- Never import `globals.css` or other owner CSS from `app/layout.tsx` or statically from a boundary file.
- Owner colours come from tokens in `globals.css` (`--bg`, `--panel`, `--ink`, ...). Dark values sit under `[data-theme="dark"]` and the `prefers-color-scheme` block, both guarded by `:not(:has(body > .site))`. `.bld-frame` and `.pv` repeat the light tokens so pictures of a site stay light.

## The AI assistant

Each site can switch on an assistant (editor -> assistant tab). The design
comes from KnowledgeBot Studio:

- **Grounded, answer-only.** It answers from the site's own sections plus
  notes the owner adds, in English or 中文, and says so when it doesn't know.
- **Handover.** Unanswered questions offer WhatsApp or the enquiry form.
- **Review queue.** Owners see every question under "Chat questions", with the
  unanswered ones flagged as gaps to fill.
- **Privacy.** Emails, phone numbers and NRIC numbers are masked before a
  question is stored.
- **Spend guards.** Same-site requests only. Per visitor: 8 messages a minute,
  80 a day. Per site: 300 a day. Platform ceiling: 30000 a day. Enquiries: 3 a
  minute and 20 a day per visitor, 300 a day per site. Enforced in the
  database. Owner AI actions: 12 a minute, 200 a day.

It runs through Vercel AI Gateway, signed in by the deployment itself, so no
API key is stored. `CHAT_MODEL` picks the model (default `openai/gpt-oss-120b`,
which works on the gateway's free tier). For local development, `vercel env
pull` fetches a short-lived sign-in token.

## Database

Apply `supabase/migrations/` in filename order.

| Migration | What it does | When |
|---|---|---|
| `20261203000000_init_sites_published_leads.sql` | `sites` (owner draft), `published_sites`, `leads`, with row-level security. | Deploy |
| `20261203010000_chat_logs_and_usage.sql` | `chat_logs`, per-day `chat_usage`, `chat_take()`. | Deploy |
| `20261204000000_server_gated_writes_and_limits.sql` | `app_secrets`, `rate_buckets`, `rate_take()`, `server_ok()`, `guest_*` functions, `ai_take()`. Needs the token hash (Deploy step 3). | Deploy |
| `20261204010000_close_direct_public_writes.sql` | Removes direct public writes to `leads` and `chat_logs`. | **Only after `SERVER_TOKEN` is verified in production** (Deploy step 7). |
| `20261205000000_retention.sql` | `rate_take()` also deletes `chat_logs` older than 180 days and `chat_usage` older than 35 days; adds a sitemap index. | **Not in the repository yet and NOT applied.** It is held back until the owner approves the 180-day deletion; it would apply after the earlier migrations. |
| `20261210000000_site_images_bucket.sql` | Public bucket `site-images` (2 MB, JPEG/PNG/WebP) and owner-only storage policies. | Needed for photo upload. Until applied, uploads answer 501 `storage_off` ("not switched on"). |

## Deploy

1. Apply the migrations marked Deploy above, in filename order, **except**
   `20261204010000_close_direct_public_writes.sql` (step 7) and
   `20261205000000_retention.sql` (see Database; not approved). Add
   `20261210000000_site_images_bucket.sql` to enable photo upload.
2. Generate a random token of 32+ characters (e.g. `openssl rand -hex 32`).
3. Store its SHA-256 hex in the database (replace the placeholder with your
   own hash; never commit the token or paste it into SQL):
   ```sql
   insert into app_secrets (name, hash) values ('server', '<sha256-hex-of-token>');
   ```
4. Set `SERVER_TOKEN` (and the other variables above) in Vercel.
5. Deploy.
6. Test one enquiry and one chat message on a published site.
7. Only then apply `20261204010000_close_direct_public_writes.sql`, which
   removes direct public writes.

Production refuses visitor writes while `SERVER_TOKEN` is missing. The
database-enforced spend guards also apply only when `SERVER_TOKEN` is set.

Also: with a wildcard domain (`*.yourdomain`) attached in Vercel, set both
root-domain variables. In Supabase, set Authentication -> URL Configuration ->
Site URL to the deployed address so confirmation and reset emails link back.
Add `<your origin>/auth/callback` to the Authentication -> URL Configuration
redirect allow-list; password reset does not work without it.

Password-reset links must be opened in the same browser that requested them.

## Photo upload

Every image field in the editor (hero, gallery, team photo, logos, PayNow QR,
project image) has an "Upload photo" button and drop zone, with "or paste a
link" as a fallback, and a library of the site's earlier photos. The browser
shrinks photos to 1600 px (JPEG/WebP, which also strips location data) before
sending them to `POST /api/sites/[slug]/images`. The server accepts only JPEG,
PNG or WebP (checked by file signature) up to 2 MB, at most 60 per site, and
stores them in the public Supabase Storage bucket `site-images` as
`<slug>/<random>.<ext>`. The field keeps a plain https URL. A photo can be
deleted only while no draft, published copy or other site of the owner uses it
(`409 in_use`). Deleting a site removes its photos unless another of the
owner's sites still shows them.

## Development

| Script | What it does |
|---|---|
| `npm run dev` | Dev server. |
| `npm run build` / `npm start` | Production build / serve. |
| `npm run lint` | ESLint. |
| `npm test` | Vitest, two projects: `node` (`tests/**/*.test.ts`, lib and API routes) and `components` (`tests/components/**`, jsdom, one shared environment). |

Next.js here is 16.x with breaking changes: read the guides in
`node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).

### Strings

- `lib/ui.ts`: owner-app wording, plus the glossary at the top (site, section, enquiry, publish, assistant ...). Keep every new string en and zh in step.
- `lib/siteText.ts`: fixed wording on published sites (form labels, buttons, notices).
- `components/builder/strings.ts`: editor-only strings, shortcuts and help.
- Section labels and fields live in `lib/blocks.ts`.

### Add a section type

1. Add the type to `BlockType` in `lib/types.ts`.
2. Add an entry to `BLOCKS` in `lib/blocks.ts` (label, blurb, `icon` from `components/Icon.tsx`, `fields`, `create()`). The inspector, copilot prompt, validation and chat knowledge are generated from it.
3. Add a `case` to `RenderBlock` in `components/site/Blocks.tsx` (the switch has no default, so TypeScript flags a missing case). Add the type to `NAV_TYPES` there if it should appear in the header nav.
4. Style it in `app/site.css` using `@container`.
5. Optional: add it to `PAGE_ORDER` (where it lands on new pages) and to a `MODULES` entry; list sample fields in `SAMPLE` in `lib/check.ts`; describe it in the first-draft prompt in `lib/ai.ts`; add inline-editable fields in `components/builder/InlineText.tsx` if needed.
6. Add tests (see below).

### Testing notes

- Pure logic (`hours`, `history`, `images`, `qr`, `templates`, `ogCard`, `check`, `siteHealth`, `siteUrl`) is tested in the `node` project. API routes are tested with mocked Supabase.
- Component tests (`tests/components/`) use Testing Library in jsdom. `isolate: false`, so tests must clean up after themselves (`tests/setup.ts` does the common cases).
- `server-only` is stubbed in `tests/stubs/`.
- Tests never touch real Supabase, storage or the AI gateway.

## Known limitations

- Photo upload has never been exercised against real Supabase Storage; tests use mocks.
- The password-reset recovery check (`amr` claim, `app/api/auth/password/route.ts`) is verified only against mocks.
- The share card text falls back to English when a name or subtitle has Chinese characters (the bundled font is Latin only); with no usable text it shows a neutral card with the colour and address.
- The open-now badge always uses Asia/Singapore time; a site has no timezone setting.
- Open-now reads only clear hours; ambiguous rows (for example "9" with no am/pm) mean no badge.
- Burst limits in `lib/rateLimit.ts` are per server instance; the limits that hold are in the database and apply only when `SERVER_TOKEN` is set.
- At most 10 sites per owner and 60 sections per page.

## Not built yet

- File upload and website import for the assistant's knowledge.
- Online booking with time slots, card checkout and shop components (phase 3; shown as "coming soon" in the palette).
