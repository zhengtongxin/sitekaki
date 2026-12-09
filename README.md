# SiteKaki

A website builder for small businesses. Owners drag in the components they
need, edit the wording in English and 中文, and publish to their own subdomain.

Features:

- **Builder.** Drag-and-drop components, bilingual (English / 中文) editing, autosave, publish.
- **AI builder and copilot.** Draft a site from a description; the copilot edits it on request.
- **Section rewrite.** AI rewrites one section's wording.
- **Publish check.** AI review of a site before it goes live.
- **Enquiries.** Public form, owner inbox, CSV export, AI reply drafts.
- **Chat assistant.** Per-site, answer-only assistant with a review queue of visitor questions.
- **Accounts.** Sign-up, sign-in, password reset (Supabase Auth).
- **SEO.** `sitemap.xml` and `robots.txt`.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev
```

Open http://localhost:3000 and create an account. Locally each published site
is served at `http://<name>.localhost:3000`.

Other scripts: `npm test` (vitest, needs no env vars), `npm run lint`,
`npm run build`.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key (safe to expose). |
| `SERVER_TOKEN` | Production only | 32+ character secret. Production refuses visitor writes (enquiries, chat logs) without it. |
| `ROOT_DOMAIN` | No | Server-side root domain for `<slug>.<root>` routing. |
| `NEXT_PUBLIC_ROOT_DOMAIN` | No | Same domain, for the browser. Set both. |
| `CHAT_MODEL` | No | AI Gateway model ID (default `openai/gpt-oss-120b`). |

## URLs

With `ROOT_DOMAIN` set, sites live at `https://<slug>.<root>/`. When no root
domain is set, sites are served at /s/<slug> on the app's own domain.

## How it fits together

| Path | What it is |
|---|---|
| `lib/blocks.ts` | The component registry. Each entry lists a component's fields and default content; the editing panel is generated from it. |
| `components/site/Blocks.tsx` | How each component looks on a site. Used by both the builder preview and the published page. |
| `components/builder/` | The drag-and-drop builder and its editing panel. |
| `app/s/[slug]` | The published site. |
| `proxy.ts` | Sends `<slug>.<root domain>` to that tenant's published site. |
| `lib/store.ts` | All database access (Supabase). |
| `lib/knowledge.ts`, `lib/chat.ts` | The AI assistant: turns a site into knowledge, picks what is relevant, and asks the model for an answer-only reply. |
| `components/site/ChatWidget.tsx` | The chat window visitors use. |
| `supabase/migrations/` | Tables and the access rules that keep each owner's sites private. |
| `app/login`, `app/auth` | Owner sign-up, sign-in and sign-out (Supabase Auth). |
| `lib/seed.ts` | Starter layouts and the invented demo business. |
| `lib/siteUrl.ts` | Public addresses of the platform and of each published site. |
| `lib/history.ts` | Undo/redo stacks for the builder. |
| `lib/linkify.ts` | Turns URLs and emails in assistant replies into safe links. |
| `lib/chatReply.ts` | Parses the model's reply into answer, answered flag and optional lead. |
| `components/builder/useAutosave.ts` | Debounced autosave with retry on network, 429 and 5xx errors. |

To add a component: add an entry to `lib/blocks.ts`, a `case` in
`components/site/Blocks.tsx`, and its type to `BlockType` in `lib/types.ts`.

## The AI assistant

Each site can switch on an assistant (builder -> site settings). The design
comes from KnowledgeBot Studio:

- **Grounded, answer-only.** It answers from the site's own sections plus
  notes the owner adds, in English or 中文, and says so when it doesn't know.
- **Handover.** Unanswered questions offer WhatsApp or the enquiry form.
- **Review queue.** Owners see every question under "Chat questions", with the
  unanswered ones flagged as gaps to fill.
- **Privacy.** Emails, phone numbers and NRIC numbers are masked before a
  question is stored.
- **Spend guards.** Same-site requests only. Per visitor: 8 messages a minute,
  80 a day. Per site: 300 a day. Platform ceiling: 30000 a day. Enforced in
  the database. Owner AI actions: 12 a minute, 200 a day.

It runs through Vercel AI Gateway, signed in by the deployment itself, so no
API key is stored. `CHAT_MODEL` picks the model (default `openai/gpt-oss-120b`,
which works on the gateway's free tier). For local development, `vercel env
pull` fetches a short-lived sign-in token.

## Deploy

1. Apply `supabase/migrations/` in filename order, **except**
   `20261204010000_close_direct_public_writes.sql` (step 7) and
   `20261205000000_retention.sql` (see Retention; not approved).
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
Site URL to the deployed address so confirmation and reset emails link back. Add `<your origin>/auth/callback`
to the Authentication -> URL Configuration redirect allow-list.

Password-reset links must be opened in the same browser that requested them.

## Retention

Chat logs older than 180 days (and `chat_usage` rows older than 35 days) will
be deleted, as a side effect of `rate_take()`, once `20261205000000_retention.sql`
is applied. Do not apply it until you approve that policy. It must be applied
after the earlier migrations.

## Photo upload

Every image field in the editor (hero, gallery, team photo, logos, PayNow QR,
project image) has an "Upload photo" button and drop zone, with "or paste a
link" as a fallback. The browser shrinks photos to 1600 px (JPEG/WebP, which
also strips location data) before sending them to `POST /api/sites/[slug]/images`.
The server accepts only JPEG, PNG or WebP (checked by file signature) up to
2 MB, at most 60 per site, and stores them in the public Supabase Storage bucket
`site-images` as `<slug>/<random>.<ext>`. The field keeps a plain https URL.

It needs `supabase/migrations/20261210000000_site_images_bucket.sql` applied
(bucket plus owner-only storage policies). Until then uploads answer 501
`storage_off` and the editor asks owners to paste a link instead.

## Not built yet

- File upload and website import for the assistant's knowledge.
- Online booking with time slots, card checkout and shop components (phase 3).
