"use client"

import { useState, useCallback } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, LogOut } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"
import { useAuthContext } from "@/context/auth-context"

const navItems = [
  { icon: "home", label: "Home", href: "/dashboard" },
  { icon: "/icons/pratice.svg", label: "Practice mode", href: "/practice" },
  { icon: "/icons/video-sidebar.svg", label: "Mock Interview", href: "/mock-interview" },
  { icon: "/icons/analytics.svg", label: "Analytics", href: "/analytics" },
]

export function Sidebar() {
  const [expanded, setExpanded] = useState(true)
  const pathname = usePathname()
  const { signOut } = useAuthContext()

  const handleSignOut = useCallback(() => {
    signOut()
  }, [signOut])

  return (
    <motion.aside
      animate={{ width: expanded ? 220 : 87 }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      className="flex flex-col h-full bg-[var(--sidebar)] border-r border-[var(--sidebar-border)] py-4 overflow-hidden"
    >
      {/* Header */}
      <div className={cn("flex items-center mb-4 px-4", expanded ? "justify-between" : "justify-center")}>
        <AnimatePresence>
          {expanded && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="text-white font-semibold text-base"
            >
              Prepwise
            </motion.span>
          )}
        </AnimatePresence>
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center justify-center w-10 h-10 rounded-xl text-white/70 hover:text-white transition-colors"
        >
          <Image src="/icons/sidebar.svg" alt="Toggle sidebar" width={17} height={14} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-1 flex-1 px-3">
        {navItems.map((item) => {
          const isActive = item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href)

          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl transition-colors",
                expanded ? "h-11 px-3" : "h-12 w-12 justify-center mx-auto",
                isActive
                  ? "bg-[var(--sidebar-active)]"
                  : "hover:bg-white/10"
              )}
            >
              {item.icon === "home" ? (
                <Home
                  size={20}
                  className={cn("shrink-0", isActive ? "text-[var(--sidebar-active-icon)]" : "text-white/50")}
                />
              ) : (
                <Image
                  src={item.icon}
                  alt={item.label}
                  width={20}
                  height={20}
                  className="shrink-0"
                />
              )}
              <AnimatePresence>
                {expanded && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.15 }}
                    className={cn(
                      "text-sm whitespace-nowrap overflow-hidden",
                      isActive ? "text-[var(--sidebar-active-icon)] font-medium" : "text-white/70"
                    )}
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </Link>
          )
        })}
      </nav>

      {/* Sign out */}
      <div className="px-3">
        <button
          onClick={handleSignOut}
          className={cn(
            "flex items-center gap-3 rounded-xl text-white/50 hover:text-white transition-colors",
            expanded ? "h-11 px-3" : "h-12 w-12 justify-center mx-auto"
          )}
        >
          <LogOut size={20} className="shrink-0" />
          <AnimatePresence>
            {expanded && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.15 }}
                className="text-sm whitespace-nowrap overflow-hidden"
              >
                Sign out
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
    </motion.aside>
  )
}
