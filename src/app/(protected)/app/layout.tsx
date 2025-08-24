import { redirect } from 'next/navigation'
import { ReactNode } from 'react'
import { createSupabaseServerClient } from '@/lib/supabase/serverClient'
import { NavBar } from '@/components/NavBar'

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    redirect('/login')
  }

  return (
    <div className="min-h-screen">
      <NavBar />
      {children}
    </div>
  )
}

