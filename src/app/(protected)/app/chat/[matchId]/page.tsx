"use client"
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useParams } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/browserClient'

type Message = { id: string; sender_id: string; body: string; created_at: string }

export default function ChatPage() {
  const { matchId } = useParams<{ matchId: string }>()
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [userId, setUserId] = useState<string>('')
  const [messages, setMessages] = useState<Message[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) setUserId(user.id)
      const { data } = await supabase
        .from('messages')
        .select('id, sender_id, body, created_at')
        .eq('match_id', matchId)
        .order('created_at', { ascending: true })
      setMessages((data ?? []) as any)
    })()
    const channel = supabase
      .channel(`messages:${matchId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` }, (payload) => {
        setMessages((prev) => [...prev, payload.new as Message])
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [matchId, supabase])

  const send = async () => {
    const body = inputRef.current?.value?.trim()
    if (!body) return
    const { error } = await supabase.from('messages').insert({ match_id: matchId, sender_id: userId, body })
    if (error) toast.error(error.message)
    if (inputRef.current) inputRef.current.value = ''
  }

  const reportOther = async () => {
    // fetch other participant id
    const { data: match } = await supabase.from('matches').select('user_a_id, user_b_id').eq('id', matchId).maybeSingle()
    const otherId = match ? (match.user_a_id === userId ? match.user_b_id : match.user_a_id) : null
    if (!otherId) return
    const reason = prompt('Reason for report?') || ''
    const details = prompt('Details (optional)') || ''
    const { error } = await supabase.rpc('submit_report', { target_user_id: otherId, reason, details })
    if (error) toast.error(error.message)
    else toast.success('Report submitted')
  }

  return (
    <main className="p-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-semibold">Chat</h2>
      <div className="mt-4 border rounded h-[60vh] flex flex-col">
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {messages.map((m) => (
            <div key={m.id} className={`max-w-[70%] px-3 py-2 rounded ${m.sender_id === userId ? 'bg-black text-white ml-auto' : 'bg-gray-100'}`}>
              <div className="text-sm">{m.body}</div>
              <div className="text-[10px] opacity-70 mt-1">{new Date(m.created_at).toLocaleTimeString()}</div>
            </div>
          ))}
        </div>
        <div className="border-t p-2 flex items-center gap-2">
          <button onClick={reportOther} className="text-xs border rounded px-2 py-1">Report</button>
          <input ref={inputRef} className="flex-1 border rounded px-3 py-2" placeholder="Type a message" />
          <button onClick={send} className="rounded bg-black text-white px-4 py-2">Send</button>
        </div>
      </div>
    </main>
  )
}

