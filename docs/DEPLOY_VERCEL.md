# Vercel & Supabase Deployment Guide

## 1. Supabase Setup
1. Apply migrations in order via SQL Editor or `npx supabase db push`:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - `supabase/migrations/0003_grants.sql`
2. Deploy the Edge Function:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase functions deploy admin-users
   ```
3. Set Edge Function secret `ALLOWED_ORIGINS` to your Vercel URL (e.g. `https://cryemic-erp.vercel.app`).
4. Create the first `super_admin` user in Supabase Auth and insert its `profiles` row (`role = 'super_admin'`, `school_id = null`, `active = true`).

## 2. Vercel Deployment (`*.vercel.app`)
1. Import `Bulbule-Tanmay/CryemicERP` in Vercel.
2. Framework Preset: **Next.js** (static export to `out/`).
3. Add Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. Deploy. Users sign in on `https://<your-project>.vercel.app/login` and their school workspace loads automatically from `profiles.school_id`.
