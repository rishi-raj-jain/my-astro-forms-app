# Type-safe forms in Astro with Actions

<img width="1600" height="900" alt="image" src="https://github.com/user-attachments/assets/18c3d84a-02a8-42a2-8963-712f326a3594" />

<p>
  Three production forms (a contact form, a waitlist, and a file upload) built on <a href="https://docs.astro.build/en/guides/actions/">Astro Actions</a> with one Zod schema per handler, validated the same way on the client and the server. No API routes, no separate backend, running on Cloudflare Workers.
</p>

Guide &rarr; https://www.launchfa.st/blog/astro-actions-forms

## Deploy your own

Needs a Cloudflare account with Workers, a D1 database, and an R2 bucket, plus a [Resend](https://resend.com) API key and a [Turnstile](https://developers.cloudflare.com/turnstile/) site/secret key pair.

```bash
# Create the D1 database and R2 bucket, then wire the ids into wrangler.jsonc
npx wrangler d1 create forms
npx wrangler r2 bucket create forms-uploads

# Apply the waitlist schema
npx wrangler d1 execute forms --remote --file=./schema.sql

# Ship it
npm run build
npx wrangler deploy
```

Set the secrets on the Worker (`wrangler secret put RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `CONTACT_FROM_EMAIL`) and expose `PUBLIC_TURNSTILE_SITE_KEY` as a build-time variable.

## Setting up locally

Node 22.12 or newer.

```bash
npm install
npx wrangler d1 execute forms --local --file=./schema.sql
npm run dev
```

The D1 binding and R2 bucket in [`wrangler.jsonc`](wrangler.jsonc) are marked `remote`, so local runs read and write the live Cloudflare resources. Use throwaway values, or point the config at separate dev resources first.

### The scripts

| Command                  | What it does                                        |
| ------------------------ | --------------------------------------------------- |
| `npm run dev`            | Astro dev server                                    |
| `npm run build`          | Production build through the Cloudflare adapter     |
| `npm run preview`        | Preview the built Worker locally                    |
| `npm run generate-types` | `wrangler types` for the Cloudflare bindings        |
| `npm run format`         | Prettier over the repo                              |

## Tech stack

- [Astro 7](https://astro.build) with [Actions](https://docs.astro.build/en/guides/actions/) and the [Cloudflare adapter](https://docs.astro.build/en/guides/integrations-guide/cloudflare/)
- [Cloudflare Workers](https://developers.cloudflare.com/workers/) for the runtime
- [Cloudflare D1](https://developers.cloudflare.com/d1/) for the waitlist
- [Cloudflare R2](https://developers.cloudflare.com/r2/) for uploads
- [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) for bot protection
- [Resend](https://resend.com) for transactional email
- [Zod](https://zod.dev) for validation, [TypeScript](https://www.typescriptlang.org) throughout

## License

[MIT](LICENSE)
