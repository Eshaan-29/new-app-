"use client"
import { useEffect, useMemo, useState } from 'react'
import { createSupabaseBrowserClient } from '@/lib/supabase/browserClient'
import { toast } from 'sonner'

type Report = { id: string; reporter_id: string; target_id: string; reason: string; details: string | null; status: string; created_at: string }
type Profile = { id: string; name: string | null }

export default function AdminPage() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [isAdmin, setIsAdmin] = useState<boolean>(false)
  const [reports, setReports] = useState<Report[]>([])
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map())

  useEffect(() => {
    ;(async () => {
      const { data: isAdminRes } = await supabase.rpc('is_admin')
      setIsAdmin(!!isAdminRes)
      if (!isAdminRes) return
      const { data: list } = await supabase.rpc('admin_list_reports')
      setReports((list ?? []) as any)
      const ids = Array.from(new Set((list ?? []).flatMap((r: any) => [r.reporter_id, r.target_id])))
      if (ids.length) {
        const { data: plist } = await supabase.from('profiles').select('id, name').in('id', ids)
        setProfiles(new Map((plist ?? []).map((p: any) => [p.id, p])))
      }
    })()
  }, [supabase])

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.rpc('admin_update_report', { report_id: id, new_status: status })
    if (error) toast.error(error.message)
    else {
      toast.success('Updated')
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
    }
  }

  const banUser = async (userId: string) => {
    const reason = prompt('Ban reason?') || ''
    const { error } = await supabase.rpc('admin_ban_user', { target_user_id: userId, reason })
    if (error) toast.error(error.message)
    else toast.success('User banned')
  }

  if (!isAdmin) {
    return <main className="p-6">Not an admin.</main>
  }

  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h2 className="text-2xl font-semibold">Admin: Reports</h2>
      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="text-left border-b">
            <th className="py-2">Created</th>
            <th>Reporter</th>
            <th>Target</th>
            <th>Reason</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((r) => (
            <tr key={r.id} className="border-b">
              <td className="py-2">{new Date(r.created_at).toLocaleString()}</td>
              <td>{profiles.get(r.reporter_id)?.name ?? r.reporter_id.slice(0, 6)}</td>
              <td>{profiles.get(r.target_id)?.name ?? r.target_id.slice(0, 6)}</td>
              <td>{r.reason}</td>
              <td>{r.status}</td>
              <td className="space-x-2">
                <button onClick={() => updateStatus(r.id, 'reviewing')} className="border rounded px-2 py-1">Review</button>
                <button onClick={() => updateStatus(r.id, 'closed')} className="border rounded px-2 py-1">Close</button>
                <button onClick={() => banUser(r.target_id)} className="border rounded px-2 py-1">Ban</button>
              </td>
            </tr>
          ))}
          {reports.length === 0 && (
            <tr>
              <td className="py-6 text-center text-gray-600" colSpan={6}>No reports</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  )
}

