"use client"
import { useMemo, useState } from 'react'
import { motion, AnimatePresence, PanInfo } from 'framer-motion'
import { toast } from 'sonner'
import { createSupabaseBrowserClient } from '@/lib/supabase/browserClient'

type Candidate = {
  id: string
  name: string | null
  university: string | null
  bio: string | null
  photos: string[] | null
}

export function FeedClient({ initial }: { initial: Candidate[] }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [candidates, setCandidates] = useState<Candidate[]>(initial)
  const [busy, setBusy] = useState(false)

  const act = async (targetId: string, isLike: boolean) => {
    setBusy(true)
    try {
      const { data, error } = await supabase.rpc('perform_swipe', { target_user_id: targetId, is_like: isLike })
      if (error) throw error
      if (isLike && data) toast.success('It’s a match!')
      setCandidates((prev) => prev.filter((c) => c.id !== targetId))
    } finally {
      setBusy(false)
    }
  }

  if (candidates.length === 0) {
    return (
      <div className="text-center py-10">
        <p className="text-gray-600">No more candidates. Check back later.</p>
      </div>
    )
  }

  const current = candidates[0]
  return (
    <div className="max-w-md mx-auto mt-6">
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="border rounded-xl overflow-hidden shadow-sm"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.8}
            onDragEnd={(_, info: PanInfo) => {
              if (busy) return
              if (info.offset.x > 120) act(current.id, true)
              else if (info.offset.x < -120) act(current.id, false)
            }}
          >
            {current.photos && current.photos[0] ? (
              <img src={current.photos[0]} alt={current.name ?? 'candidate'} className="w-full h-80 object-cover" />
            ) : (
              <div className="w-full h-80 bg-gray-200" />
            )}
            <div className="p-4">
              <h3 className="text-xl font-semibold">{current.name ?? 'Student'}</h3>
              <p className="text-gray-600">{current.university ?? ''}</p>
              {current.bio && <p className="text-sm text-gray-700 mt-2">{current.bio}</p>}
              <div className="mt-4 flex items-center gap-3">
                <button disabled={busy} onClick={() => act(current.id, false)} className="flex-1 border rounded px-4 py-2">Pass</button>
                <button disabled={busy} onClick={() => act(current.id, true)} className="flex-1 bg-black text-white rounded px-4 py-2">Like</button>
                <button disabled={busy} onClick={() => toast.custom((t) => (
                  <ReportInline supabaseUrlId={current.id} dismiss={() => toast.dismiss(t)} />
                ))} className="text-sm border rounded px-3 py-2">Report</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function ReportInline({ supabaseUrlId, dismiss }: { supabaseUrlId: string; dismiss: () => void }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submit = async () => {
    setSubmitting(true)
    const { error } = await supabase.rpc('submit_report', { target_user_id: supabaseUrlId, reason, details })
    setSubmitting(false)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Report submitted')
      dismiss()
    }
  }
  return (
    <div className="bg-white shadow border rounded p-3 w-80">
      <div className="font-medium">Report</div>
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" className="mt-2 w-full border rounded px-2 py-1 text-sm" />
      <textarea value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Details (optional)" className="mt-2 w-full border rounded px-2 py-1 text-sm" />
      <div className="mt-2 flex justify-end gap-2">
        <button onClick={dismiss} className="text-sm px-3 py-1 border rounded">Cancel</button>
        <button disabled={submitting} onClick={submit} className="text-sm px-3 py-1 rounded bg-black text-white">Submit</button>
      </div>
    </div>
  )
}

