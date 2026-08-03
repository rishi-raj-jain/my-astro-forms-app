# Type-safe forms in Astro with Actions

<img width="1600" height="900" alt="image" src="https://github.com/user-attachments/assets/18c3d84a-02a8-42a2-8963-712f326a3594" />

<p>
  Three production forms &mdash; a contact form, a waitlist, and a file upload &mdash; built on <a href="https://docs.astro.build/en/guides/actions/">Astro Actions</a> with one Zod schema per handler, validated the same way on the client and the server. No API routes, no separate backend, running on Cloudflare Workers.
</p>

Guide &rarr; https://www.launchfa.st/blog/astro-actions-forms

## Introduction

An [Astro Action](https://docs.astro.build/en/guides/actions/) is a server function you call like a typed method from the browser. Each one declares `accept: 'form'` and a [Zod](https://zod.dev) schema, so the same rules parse `FormData` before your handler runs and surface as field-level errors in the UI. Bad input never reaches the business logic, and the client and server can never drift apart.

Everything lives in [`src/actions/index.ts`](src/actions/index.ts). The three handlers each lean on a different piece of the Cloudflare stack:

- **`contact`** verifies a [Turnstile](https://developers.cloudflare.com/turnstile/) token, then sends the message with [Resend](https://resend.com).
- **`joinWaitlist`** writes the email to a [D1](https://developers.cloudflare.com/d1/) table and mails a confirmation, treating a duplicate as success.
- **`upload`** validates a file by size and type, then stores it in an [R2](https://developers.cloudflare.com/r2/) bucket.

## The forms

### Contact

Name, email, and message, gated by a Turnstile widget. The action reads `CF-Connecting-IP`, calls Cloudflare's `siteverify` endpoint, and rejects the submission with a `FORBIDDEN` [`ActionError`](https://docs.astro.build/en/guides/actions/#handling-errors) before it ever touches Resend if the anti-bot check fails.

```ts
const passed = await verifyTurnstile(input['cf-turnstile-response'], env.TURNSTILE_SECRET_KEY, ip)
if (!passed) {
  throw new ActionError({ code: 'FORBIDDEN', message: 'Anti-bot verification failed. Please try again.' })
}
```

### Waitlist

A single email field. The insert is idempotent: the `email` column is the primary key, so a repeat signup raises a `UNIQUE` violation that the handler swallows and reports as success.

```ts
try {
  await env.forms.prepare('INSERT INTO waitlist (email, created_at) VALUES (?, ?)').bind(input.email, new Date().toISOString()).run()
} catch (err) {
  if (!String(err).includes('UNIQUE')) throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'Could not join the waitlist. Please try again.' })
}
```

### Upload

PNG, JPEG, or PDF up to 5 MB, enforced by Zod refinements on the `File` itself &mdash; empty files, oversized files, and disallowed types are all rejected before the upload runs. The file lands in R2 under a random key with its content type preserved.

```ts
input: z.object({
  file: z
    .instanceof(File, { message: 'Please choose a file to upload.' })
    .refine((f) => f.size > 0, 'The selected file is empty.')
    .refine((f) => f.size <= 5 * 1024 * 1024, 'File must be 5 MB or smaller.')
    .refine((f) => ['image/png', 'image/jpeg', 'application/pdf'].includes(f.type), 'Only PNG, JPEG, or PDF files are allowed.'),
})
```

## How it works

The client imports the actions directly and submits `FormData`. Because the schema runs on both sides, [`isInputError`](https://docs.astro.build/en/guides/actions/#displaying-form-input-errors) lets the page pull a typed, field-level message straight off the error.

```ts
import { actions, isInputError } from 'astro:actions'

const { data, error } = await action(new FormData(form))
if (error) {
  status.textContent = isInputError(error) ? (Object.values(error.fields).flat()[0] ?? 'Please check the form.') : error.message
  return
}
```

Bindings and secrets come from the Cloudflare runtime through `cloudflare:workers`, so the handlers read `env.forms` (D1), `env.forms_uploads` (R2), and the Resend and Turnstile keys with no config plumbing of their own. The bindings are declared once in [`wrangler.jsonc`](wrangler.jsonc).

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

The D1 binding and R2 bucket in [`wrangler.jsonc`](wrangler.jsonc) are marked `remote`, so local runs read and write the live Cloudflare resources &mdash; use throwaway values, or point the config at separate dev resources first.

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
