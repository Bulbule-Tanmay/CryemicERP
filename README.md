# CryemicERP

Multi-school SaaS for small Indian schools. Built as a Next.js static export PWA backed by Supabase (PostgreSQL + RLS + Auth + Storage + Edge Functions) and deployed on **Vercel** (`*.vercel.app`).

School context (branding, settings, role, and permissions) is resolved automatically from the user's profile after login — no per-school subdomains required.

## Prerequisites

- Node.js 22+ and npm 10+
- A [Supabase](https://supabase.com) project (cloud/remote — no Docker required)
- A [Vercel](https://vercel.com) account for hosting

## Local Setup

1. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your Supabase project settings.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Verification Commands

- `npm run lint` — ESLint checks
- `npm run typecheck` — strict TypeScript check
- `npm test` — Vitest unit tests (`--passWithNoTests` until Phase 1+)
- `npm run build` — static export to `out/`
