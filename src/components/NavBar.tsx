"use client"
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export function NavBar() {
  const router = useRouter()
  const onLogout = async () => {
    await fetch('/app/logout', { method: 'POST' })
    router.replace('/login')
  }
  return (
    <header className="border-b">
      <div className="mx-auto max-w-4xl px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/app" className="font-semibold">UniDate</Link>
          <nav className="text-sm text-gray-700 flex items-center gap-4">
            <Link href="/app/feed" className="hover:underline">Feed</Link>
            <Link href="/app/matches" className="hover:underline">Matches</Link>
            <Link href="/app/profile" className="hover:underline">Profile</Link>
          </nav>
        </div>
        <button onClick={onLogout} className="text-sm rounded-md border px-3 py-1.5 hover:bg-gray-50">Logout</button>
      </div>
    </header>
  )
}

