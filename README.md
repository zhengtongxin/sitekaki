# SiteKaki

A website builder for small businesses. Owners drag in the components they
need, edit the wording in English and 中文, and publish to their own subdomain.

Built so far: the builder, the core components, publishing, owner accounts,
and an AI chat assistant for each site.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and publishable key
npm run dev
```

Open http://localhost:3000 and create an account. Locally each published site
is served at `http://<name>.localhost:3000`.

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
- **Spend guards.** Same-site requests only, 8 messages a minute per visitor,
  300 a day per site and 3000 a day across the platform.

It runs through Vercel AI Gateway, signed in by the deployment itself, so no
API key is stored. `CHAT_MODEL` picks the model (default `openai/gpt-oss-120b`,
which works on the gateway's free tier). For local development, `vercel env
pull` fetches a short-lived sign-in token.

## Hosting notes

- Without a custom domain, published sites live at `/s/<name>`. To give each
  site its own subdomain, attach a wildcard domain (`*.yourdomain`) in Vercel
  and set `ROOT_DOMAIN` and `NEXT_PUBLIC_ROOT_DOMAIN` to `yourdomain`.
- In Supabase, set Authentication -> URL Configuration -> Site URL to the
  deployed address so sign-up confirmation emails link back to it.

## Not built yet

- Password reset.
- Image upload. Images are added by link.
- Rate limiting on the public enquiry form.
- File upload and website import for the assistant's knowledge.
- Online booking with time slots, card checkout and shop components (phase 3).
