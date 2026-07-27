/// <reference path="../.astro/types.d.ts" />

type Env = {
  DB: D1Database
  BUCKET: R2Bucket
  RESEND_API_KEY: string
  TURNSTILE_SECRET_KEY: string
  CONTACT_FROM_EMAIL: string
  CONTACT_TO_EMAIL: string
}

type Runtime = import('@astrojs/cloudflare').Runtime<Env>

declare namespace App {
  interface Locals extends Runtime {}
}
