"use client"

import { useState, useCallback } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, LogOut, X } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"
import { useAuthContext } from "@/context/auth-context"

const navItems = [
  { icon: "home", label: "Home", href: "/dashboard" },
  { icon: "/icons/pratice.svg", label: "Practice mode", href: "/practice" },
  { icon: "/icons/video-sidebar.svg", label: "Mock Interview", href: "/mock-interview" },
  { icon: "/icons/analytics.svg", label: "Analytics", href: "/analytics" },
]

export function MobileHeader() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { signOut } = useAuthContext()

  const handleSignOut = useCallback(() => {
    setOpen(false)
    signOut()
  }, [signOut])

  return (
    <>
      <header className="flex md:hidden items-center justify-between px-4 py-3 bg-[var(--sidebar)] border-b border-[var(--sidebar-border)]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setOpen(true)}
            className="flex items-center justify-center w-8 h-8 text-white/70"
          >
            <Image src="/icons/sidebar.svg" alt="Menu" width={17} height={14} />
          </button>
          <span className="text-white font-semibold text-base">Prepwise</span>
        </div>
        <Image
          src="/image/profile-pic.jpg"
          alt="Profile"
          width={32}
          height={32}
          className="w-8 h-8 rounded-full object-cover"
        />
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden fixed inset-0 bg-black/50 z-40"
              onClick={() => setOpen(false)}
            />
            {/* Drawer */}
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="md:hidden fixed inset-y-0 left-0 w-[260px] bg-[var(--sidebar)] z-50 flex flex-col py-4"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 mb-4">
                <span className="text-white font-semibold text-base">Prepwise</span>
                <button
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center w-8 h-8 text-white/70 hover:text-white transition-colors"
                >
                  <X size={20} />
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
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-3 h-11 px-3 rounded-xl transition-colors",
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
                      <span
                        className={cn(
                          "text-sm whitespace-nowrap",
                          isActive ? "text-[var(--sidebar-active-icon)] font-medium" : "text-white/70"
                        )}
                      >
                        {item.label}
                      </span>
                    </Link>
                  )
                })}
              </nav>

              {/* Sign out */}
              <div className="px-3">
                <button onClick={handleSignOut} className="flex items-center gap-3 h-11 px-3 rounded-xl text-white/50 hover:text-white transition-colors">
                  <LogOut size={20} className="shrink-0" />
                  <span className="text-sm whitespace-nowrap">Sign out</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
