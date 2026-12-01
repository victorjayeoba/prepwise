"use client"

import Link from "next/link"
import { LogOut } from "lucide-react"
import { useAuthContext } from "@/context/auth-context"

export function Navbar() {
  const { user, loading, signOut } = useAuthContext()

  return (
    <nav className="w-full">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="text-xl font-semibold italic font-[family-name:var(--font-cormorant)] text-2xl text-[var(--text-heading)]">
          Prepwise
        </Link>
        {!loading && (
          <div className="flex items-center gap-4">
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="text-xs font-[family-name:var(--font-dm-mono)] font-light border border-gray-300 text-[var(--text-heading)] px-5 py-2 rounded-none hover:bg-[var(--landing-black)] hover:text-white hover:border-[var(--landing-black)] transition-colors tracking-wide uppercase"
                >
                  Dashboard
                </Link>
                <button
                  onClick={signOut}
                  aria-label="Sign out"
                  className="text-[var(--text-body)] hover:text-[var(--text-heading)] transition-colors"
                >
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <Link
                href="/auth"
                className="text-xs font-[family-name:var(--font-dm-mono)] font-light border border-gray-300 text-[var(--text-heading)] px-5 py-2 rounded-none hover:bg-[var(--landing-black)] hover:text-white hover:border-[var(--landing-black)] transition-colors tracking-wide uppercase"
              >
                Start for Free
              </Link>
            )}
          </div>
        )}
      </div>
    </nav>
  )
}
