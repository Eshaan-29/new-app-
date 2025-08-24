import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase/serverClient'

type MatchRow = { id: string; user_a_id: string; user_b_id: string; created_at: string; last_message_at: string | null }
type ProfileRow = { id: string; name: string | null; university: string | null; photos: string[] | null }

export default async function MatchesPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: matches } = await supabase
    .from('matches')
    .select('id, user_a_id, user_b_id, created_at, last_message_at')
    .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
    .order('last_message_at', { ascending: false, nullsFirst: false })

  const otherIds = Array.from(new Set((matches ?? []).map((m: any) => (m.user_a_id === user.id ? m.user_b_id : m.user_a_id)))) as string[]
  const { data: others } = otherIds.length
    ? await supabase.from('profiles').select('id, name, university, photos').in('id', otherIds)
    : { data: [] as ProfileRow[] }
  const idToProfile: Map<string, ProfileRow> = new Map(((others ?? []) as ProfileRow[]).map((p) => [p.id, p]))

  return (
    <main className="p-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-semibold">Matches</h2>
      <ul className="mt-6 divide-y">
        {(matches as MatchRow[] | null ?? []).map((m) => {
          const otherId = m.user_a_id === user.id ? m.user_b_id : m.user_a_id
          const p = idToProfile.get(otherId)
          return (
            <li key={m.id} className="py-3 flex items-center gap-3">
              {p?.photos?.[0] ? (
                <img src={p.photos[0]} alt="avatar" className="w-12 h-12 rounded-full object-cover" />
              ) : (
                <div className="w-12 h-12 rounded-full bg-gray-300" />
              )}
              <div className="flex-1">
                <div className="font-medium">{p?.name ?? 'Student'}</div>
                <div className="text-sm text-gray-600">{p?.university ?? ''}</div>
              </div>
              <Link href={`/app/chat/${m.id}`} className="text-sm border rounded px-3 py-1.5">Chat</Link>
            </li>
          )
        })}
        {(!matches || matches.length === 0) && (
          <li className="py-6 text-center text-gray-600">No matches yet</li>
        )}
      </ul>
    </main>
  )
}

