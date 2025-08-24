Setup Supabase for UniDate

1) Create a Supabase project at https://supabase.com
2) Copy your Project URL and anon key into `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=your-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon
```

3) Apply the database schema:
   - Open the SQL editor in Supabase
   - Paste the contents of `supabase/schema.sql`
   - Run it. It creates tables, RLS policies, and RPCs.

4) Auth settings:
   - Enable Email auth (magic link)
   - Restrict to campus domains via Auth -> Email -> Domain allow list (optional)

5) Storage (later for photos):
   - Create a `profile-photos` bucket (public)
   - We’ll add signed upload/download rules in a next step.

6) Local dev:
   - Update `.env.local` with real Supabase values
   - Run `npm run dev` and open http://localhost:3000

