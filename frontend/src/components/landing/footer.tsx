export function Footer() {
  return (
    <footer className="border-t border-gray-100 py-8">
      <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <span className="text-sm font-serif italic text-[var(--text-heading)]">Prepwise</span>
        <span className="text-xs text-[var(--text-body)]">
          &copy; {new Date().getFullYear()} Prepwise. All rights reserved.
        </span>
      </div>
    </footer>
  )
}
