# Shopfront (working name)

A website builder for small businesses. Owners drag in the components they
need, edit the wording in English and 中文, and publish to their own subdomain.

This is phase 1: the builder, the core components and publishing.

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
| `supabase/migrations/` | Tables and the access rules that keep each owner's sites private. |
| `app/login`, `app/auth` | Owner sign-up, sign-in and sign-out (Supabase Auth). |
| `lib/seed.ts` | Starter layouts and the invented demo business. |

To add a component: add an entry to `lib/blocks.ts`, a `case` in
`components/site/Blocks.tsx`, and its type to `BlockType` in `lib/types.ts`.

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
- AI chat, booking, payments and shop components (phases 2 and 3).
