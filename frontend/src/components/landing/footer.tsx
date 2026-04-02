import Link from "next/link"

export function Footer() {
  return (
    <footer className="border-t border-gray-100 py-8">
      <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <span className="text-sm font-serif italic text-[var(--text-heading)]">Prepwise</span>
        <span className="text-xs text-[var(--text-body)]">
          &copy; {new Date().getFullYear()} Prepwise. All rights reserved.
        </span>
        <div className="flex items-center gap-6">
          <Link href="#" className="text-xs uppercase tracking-wider text-[var(--text-body)] hover:text-[var(--text-heading)] transition-colors">
            Privacy
          </Link>
          <Link href="#" className="text-xs uppercase tracking-wider text-[var(--text-body)] hover:text-[var(--text-heading)] transition-colors">
            Terms
          </Link>
          <Link href="#" className="text-xs uppercase tracking-wider text-[var(--text-body)] hover:text-[var(--text-heading)] transition-colors">
            Contact
          </Link>
        </div>
      </div>
    </footer>
  )
}
