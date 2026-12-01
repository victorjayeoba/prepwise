/** Dashboard navigation, shared by the sidebar, the mobile drawer and the landing-page preview. */
export const navItems = [
  { icon: "home", label: "Home", href: "/dashboard" },
  { icon: "/icons/practice.svg", label: "Practice mode", href: "/practice" },
  { icon: "/icons/video-sidebar.svg", label: "Mock Interview", href: "/mock-interview" },
  { icon: "/icons/analytics.svg", label: "Analytics", href: "/analytics" },
] as const

export function isNavActive(pathname: string, href: string): boolean {
  return href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href)
}
