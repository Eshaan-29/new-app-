import { createSupabaseServerClient } from '@/lib/supabase/serverClient'
import { FeedClient } from '@/components/FeedClient'

export default async function FeedPage() {
  const supabase = await createSupabaseServerClient()
  const { data: candidates } = await supabase.rpc('get_candidates', { fetch_limit: 20 })
  return (
    <main className="p-6">
      <h2 className="text-2xl font-semibold">Discover</h2>
      <FeedClient initial={(candidates ?? []) as any} />
    </main>
  )
}

