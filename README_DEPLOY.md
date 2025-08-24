Deploy to Vercel (Next.js + Supabase)

Prereqs
- Supabase project with schema applied from `supabase/schema.sql`
- Storage bucket `profile-photos` (public)

Steps
1) Push this repo to GitHub (or connect from local)
2) Create a Vercel project and import the repo
3) Set Environment Variables in Vercel (Project Settings → Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon key
   - `NEXT_PUBLIC_SITE_URL` = your Vercel URL (e.g., https://your-app.vercel.app)
4) Supabase Auth settings:
   - Auth → URL Configuration → Site URL: set to your `NEXT_PUBLIC_SITE_URL`
   - Redirect URLs: add `${SITE_URL}/auth/callback`
   - Enable Email (Magic Link). Optionally set domain allowlist to campus domains.
5) Deploy: Vercel will build automatically on push.

Local preview
- `npm run dev` (uses `.env.local`)
- Ensure `.env.local` mirrors your Vercel environment variables

Admin setup
- Add your user id to `public.admins` table: `insert into public.admins (user_id) values ('<your-auth-user-uuid>');`
- Visit `/app/admin` after logging in

Notes
- If you see SSR cookie/type errors, ensure Next.js and `@supabase/ssr` versions match and that server cookies API is awaited as in `src/lib/supabase/serverClient.ts`.
- If images fail to load due to domain restrictions, configure Next.js images or use public URLs from Supabase Storage as implemented.

