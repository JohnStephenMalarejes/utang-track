"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Search,
  Settings,
  Sun,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { triggerNewRoute } from "@/hooks/use-new-trigger";
import { useViewport } from "@/hooks/use-viewport";
import { Button } from "@/components/ui/button";
import { ActionSheet } from "@/components/layout/mobile";
import { useUI } from "@/components/layout/ui-provider";
import { cn, haptic } from "@/lib/utils";

const NAV_GROUPS = [
  {
    label: "Ledger",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/expenses", label: "Expenses", icon: Receipt },
      { href: "/payments", label: "Payments", icon: Wallet },
    ],
  },
  {
    label: "Personal",
    items: [{ href: "/tracker", label: "Tracker", icon: CalendarDays }],
  },
  {
    label: "People",
    items: [{ href: "/members", label: "Members", icon: Users }],
  },
  {
    label: "Insights",
    items: [{ href: "/reports", label: "Reports", icon: BarChart3 }],
  },
];

const MOBILE_TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/tracker", label: "Tracker", icon: CalendarDays },
  { href: "/payments", label: "Payments", icon: Wallet },
  { href: "/members", label: "People", icon: Users },
];

const ALL_ITEMS = [...NAV_GROUPS.flatMap((g) => g.items), { href: "/settings", label: "Settings", icon: Settings }];

/** Icon-only PesoFlow wallet + cashflow spark emblem (crisp inline vector, adapts dynamically to active accent). */
export function BrandMark({ className }) {
  return (
    <span className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center", className)}>
      <svg viewBox="0 0 100 100" fill="none" className="h-full w-full" aria-label="PesoFlow">
        <rect x="4" y="4" width="92" height="92" rx="22" fill="#131C36" />
        <rect x="4.75" y="4.75" width="90.5" height="90.5" rx="21.25" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1.5" />
        {/* Rising cashflow bill peeking from wallet */}
        <path
          d="M26 36V29.2C26 26.1 28.2 23.45 31.25 22.9L54.8 18.7C58.45 18.05 61.8 20.85 61.8 24.55V36H26Z"
          fill="#5CD3A3"
          fillOpacity="0.88"
          className="fill-mint transition-colors duration-200"
        />
        {/* Minimalist wallet body */}
        <rect x="20" y="34" width="56" height="43" rx="11" fill="#FFFFFF" />
        {/* Negative-space clasp channel */}
        <rect x="52" y="46.5" width="27" height="18" rx="9" fill="#131C36" />
        {/* Mint cashflow clasp pill */}
        <rect
          x="55.5"
          y="50"
          width="23.5"
          height="11"
          rx="5.5"
          fill="#5CD3A3"
          className="fill-mint transition-colors duration-200"
        />
        <circle cx="61" cy="55.5" r="2.1" fill="#131C36" />
        {/* Fintech upward spark */}
        <path
          d="M75.5 14.5L77.55 20.45L83.5 22.5L77.55 24.55L75.5 30.5L73.45 24.55L67.5 22.5L73.45 20.45L75.5 14.5Z"
          fill="#5CD3A3"
          className="fill-mint transition-colors duration-200"
        />
      </svg>
    </span>
  );
}

/** Full logo with "PesoFlow" text (/logo-full.png, transparent background). */
export function BrandLogo({ className }) {
  return <img src="/logo-full.png" alt="PesoFlow" className={cn("h-24 w-auto object-contain", className)} />;
}

function Brand({ dark = true, collapsed = false }) {
  return (
    <Link
      href="/dashboard"
      title="PesoFlow"
      className={cn(
        "flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500",
        collapsed && "justify-center"
      )}
    >
      <BrandMark />
      {!collapsed && (
        <span className={cn("whitespace-nowrap text-[15px] font-semibold tracking-[-0.015em]", dark ? "text-white" : "text-slate-900 dark:text-white")}>
          Peso<span className={cn("font-normal", dark ? "text-mint" : "text-teal-600")}>Flow</span>
        </span>
      )}
    </Link>
  );
}

const isActive = (pathname, href) => pathname === href || pathname.startsWith(`${href}/`);

function NavLink({ href, label, icon: Icon, active, collapsed, onNavigate }) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? label : undefined}
      className={cn(
        "group flex h-9 items-center rounded-md text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500",
        collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
        active ? "bg-slate-800 text-white" : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", active ? "text-teal-400" : "text-slate-400 group-hover:text-white")} strokeWidth={1.85} />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
}

function NavList({ pathname, collapsed, onNavigate }) {
  return (
    <nav aria-label="Main" className={cn("flex-1 overflow-y-auto py-4", collapsed ? "space-y-3 px-2.5" : "space-y-5 px-3")}>
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {!collapsed && <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">{group.label}</p>}
          <div className="space-y-0.5">
            {group.items.map((item) => (
              <NavLink key={item.href} {...item} collapsed={collapsed} active={isActive(pathname, item.href)} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function AccountBlock({ email, pathname, collapsed, onNavigate }) {
  const initial = (email || "A").trim().charAt(0).toUpperCase();
  return (
    <div className={cn("space-y-1 border-t border-slate-800", collapsed ? "p-2.5" : "p-3")}>
      <NavLink href="/settings" label="Settings" icon={Settings} collapsed={collapsed} active={isActive(pathname, "/settings")} onNavigate={onNavigate} />
      {collapsed ? (
        <div className="flex flex-col items-center gap-2 pt-1">
          <span
            title={email || "Administrator"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[12px] font-semibold text-white ring-1 ring-slate-700"
          >
            {initial}
          </span>
          <form action={signOut}>
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-md px-2.5 py-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[12px] font-semibold text-white ring-1 ring-slate-700">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-white">{email || "Administrator"}</p>
            <p className="text-[11px] text-slate-400">Administrator</p>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** Desktop top bar: breadcrumb on the left, quick search + privacy + theme + primary action on the right. */
function Topbar({ pathname }) {
  const router = useRouter();
  const { privacyMode, togglePrivacy, resolvedTheme, cycleTheme, setCommandOpen } = useUI();
  const [today, setToday] = useState("");
  const [shortcutHint, setShortcutHint] = useState("Ctrl K");
  useEffect(() => {
    setToday(format(new Date(), "EEE, MMM d"));
    if (typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)) {
      setShortcutHint("⌘K");
    }
  }, []);
  const current = ALL_ITEMS.find((i) => isActive(pathname, i.href));
  const isDetail = current && pathname !== current.href;

  return (
    <header className="sticky top-0 z-20 hidden h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/[0.98] px-8 dark:border-slate-800 dark:bg-slate-950/95 lg:flex">
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
        <span className="text-slate-500 dark:text-slate-400">PesoFlow</span>
        {current && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {isDetail ? (
              <Link href={current.href} className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
                {current.label}
              </Link>
            ) : (
              <span className="font-semibold text-slate-900 dark:text-slate-100">{current.label}</span>
            )}
          </>
        )}
        {isDetail && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="font-semibold text-slate-900 dark:text-slate-100">Details</span>
          </>
        )}
      </nav>

      <div className="flex items-center gap-2">
        {/* Global Command Palette Trigger */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="inline-flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[12.5px] text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-200"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Search members, bills…</span>
          <span className="xl:hidden">Search…</span>
          <kbd className="ml-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            {shortcutHint}
          </kbd>
        </button>

        {/* Privacy Mode Eye Toggle */}
        <button
          type="button"
          onClick={togglePrivacy}
          aria-pressed={privacyMode}
          aria-label={privacyMode ? "Show peso amounts" : "Hide peso amounts"}
          title={privacyMode ? "Show amounts (Shift+P)" : "Hide amounts (Shift+P)"}
          className={cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500",
            privacyMode
              ? "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
              : "border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          )}
        >
          {privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={cycleTheme}
          aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <span className="tabular hidden h-4 text-[12px] font-medium text-slate-600 dark:text-slate-400 xl:inline">{today}</span>
        <span className="h-4 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
        <Button size="sm" onClick={() => triggerNewRoute(router, pathname, "/expenses", "expense")}>
          <Plus /> New expense
        </Button>
      </div>
    </header>
  );
}

/** Mobile top bar + iOS 27 Liquid Glass floating bottom tab bar (< lg). */
function MobileAppShell({ pathname, email }) {
  const router = useRouter();
  const { privacyMode, togglePrivacy, resolvedTheme, cycleTheme, setCommandOpen } = useUI();
  const [createOpen, setCreateOpen] = useState(false);
  const current = ALL_ITEMS.find((i) => isActive(pathname, i.href));
  const isDetail = current && pathname !== current.href;
  const settingsActive = isActive(pathname, "/settings");
  const reportsActive = isActive(pathname, "/reports");
  const initial = (email || "A").trim().charAt(0).toUpperCase();

  const activeTabIdx = MOBILE_TABS.findIndex((tab) => isActive(pathname, tab.href));
  const lastTabIdxRef = useRef(0);
  if (activeTabIdx !== -1) {
    lastTabIdxRef.current = activeTabIdx;
  }
  const pillIndex = activeTabIdx !== -1 ? activeTabIdx : lastTabIdxRef.current;

  return (
    <>
      {/* Top bar: iOS 27 Liquid Glass frosted bar (fixed & non-movable) */}
      <header className="liquid-glass-header order-1 shrink-0 z-30 touch-none select-none pt-[env(safe-area-inset-top)] lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          {isDetail ? (
            <Link
              href={current.href}
              onClick={() => haptic("light")}
              className="press -ml-1.5 inline-flex h-10 items-center gap-0.5 rounded-full pl-1 pr-3 text-[15px] font-medium text-ink"
              aria-label={`Back to ${current.label}`}
            >
              <ChevronLeft className="h-[22px] w-[22px]" strokeWidth={2} />
              {current.label}
            </Link>
          ) : (
            <Link href="/dashboard" className="flex items-center gap-2" aria-label="PesoFlow home">
              <BrandMark className="h-7 w-7" />
              <span className="text-[15.5px] font-semibold tracking-[-0.02em] text-ink">
                Peso<span className="font-normal text-mint-deep">Flow</span>
              </span>
            </Link>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                haptic("light");
                setCommandOpen(true);
              }}
              aria-label="Quick search"
              className="press inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-white/75 dark:hover:bg-slate-800/80"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => {
                haptic("light");
                togglePrivacy();
              }}
              aria-pressed={privacyMode}
              aria-label={privacyMode ? "Show peso amounts" : "Hide peso amounts"}
              className={cn(
                "press inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                privacyMode ? "bg-ink text-white" : "text-ink hover:bg-white/75 dark:hover:bg-slate-800/80"
              )}
            >
              {privacyMode ? <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.9} /> : <Eye className="h-[18px] w-[18px]" strokeWidth={1.9} />}
            </button>
            <button
              type="button"
              onClick={() => {
                haptic("light");
                cycleTheme();
              }}
              aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="press inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-white/75 dark:hover:bg-slate-800/80"
            >
              {resolvedTheme === "dark" ? <Sun className="h-[18px] w-[18px]" strokeWidth={1.9} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={1.9} />}
            </button>
            <Link
              href="/reports"
              onClick={() => haptic("light")}
              aria-label="Reports"
              aria-current={reportsActive ? "page" : undefined}
              className={cn(
                "press inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                reportsActive ? "bg-ink text-white" : "text-ink hover:bg-white/75 dark:hover:bg-slate-800/80"
              )}
            >
              <BarChart3 className="h-[18px] w-[18px]" strokeWidth={1.9} />
            </Link>
            <Link
              href="/settings"
              onClick={() => haptic("light")}
              aria-label="Settings and account"
              aria-current={settingsActive ? "page" : undefined}
              className={cn(
                "press ml-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-semibold transition-colors",
                settingsActive
                  ? "bg-ink text-white"
                  : "bg-white/85 text-ink shadow-hairline ring-1 ring-slate-900/5 dark:bg-slate-800/85 dark:ring-white/10"
              )}
            >
              {initial}
            </Link>
          </div>
        </div>
      </header>

      {/* iOS 27 Liquid Glass floating bottom navigation bar (fixed & non-movable) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-24 bg-gradient-to-t from-canvas/80 via-canvas/30 to-transparent dark:from-slate-950/85 dark:via-slate-950/35 lg:hidden"
      />
      <nav
        aria-label="Primary"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3.5 pb-[calc(env(safe-area-inset-bottom)+10px)] lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center gap-2.5">
          {/* Floating 5-tab Liquid Glass stadium capsule */}
          <div className="liquid-glass pointer-events-auto h-[62px] flex-1 touch-none select-none rounded-full p-[4px] [&_a]:touch-none">
            <div className="relative grid h-full w-full grid-cols-5">
              {/* Sliding refractive active selection pill */}
              <span
                aria-hidden="true"
                style={{
                  transform: `translate3d(${pillIndex * 100}%, 0, 0)`,
                  opacity: activeTabIdx !== -1 ? 1 : 0,
                }}
                className="liquid-glass-active pointer-events-none absolute inset-y-0 left-0 w-1/5 rounded-full transition-[transform,opacity] duration-300"
              />
              {MOBILE_TABS.map((tab, idx) => (
                <TabLink key={tab.href} {...tab} active={idx === activeTabIdx} />
              ))}
            </div>
          </div>

          {/* Detached iOS 27 circular Liquid Glass Create orb */}
          <button
            type="button"
            onClick={() => {
              haptic("medium");
              setCreateOpen(true);
            }}
            aria-label="Create new"
            aria-haspopup="dialog"
            className="liquid-glass-orb pointer-events-auto flex h-[60px] w-[60px] shrink-0 touch-none select-none items-center justify-center rounded-full transition-transform duration-200 active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
          >
            <Plus className="h-[24px] w-[24px]" strokeWidth={2.5} />
          </button>
        </div>
      </nav>

      <ActionSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create"
        actions={[
          { label: "New shared expense", description: "Log a bill and split it", icon: Receipt, primary: true, onSelect: () => triggerNewRoute(router, pathname, "/expenses", "expense") },
          { label: "Log daily expense", description: "Track personal spend on calendar", icon: CalendarDays, onSelect: () => router.push("/tracker") },
          { label: "Record payment", description: "Someone paid you back", icon: HandCoins, onSelect: () => triggerNewRoute(router, pathname, "/payments", "payment") },
          { label: "Add member", description: "Someone you share bills with", icon: UserPlus, onSelect: () => triggerNewRoute(router, pathname, "/members", "member") },
        ]}
      />
    </>
  );
}

function TabLink({ href, label, icon: Icon, active }) {
  return (
    <Link
      href={href}
      onClick={() => {
        if (!active) haptic("light");
      }}
      aria-current={active ? "page" : undefined}
      className="relative z-10 flex h-full flex-col items-center justify-center gap-[3px] rounded-full transition-transform duration-150 active:scale-[0.95] focus-visible:outline-none"
    >
      <Icon
        className={cn(
          "h-[20px] w-[20px] transition-colors duration-200",
          active ? "text-ink dark:text-mint" : "text-slate-500 dark:text-slate-400"
        )}
        strokeWidth={active ? 2.25 : 1.8}
      />
      <span
        className={cn(
          "text-[10px] leading-none tracking-[-0.015em] transition-colors duration-200",
          active ? "font-semibold text-ink dark:text-white" : "font-medium text-slate-600 dark:text-slate-400"
        )}
      >
        {label}
      </span>
    </Link>
  );
}

export function Sidebar({ email }) {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar } = useUI();
  const viewport = useViewport(1024);
  const showDesktop = viewport !== "mobile";
  const showMobile = viewport !== "desktop";

  return (
    <>
      {showDesktop && (
        <>
          {/* Desktop Sidebar (collapsible) */}
          <aside
            className={cn(
              "fixed inset-y-0 left-0 z-30 hidden flex-col bg-slate-900 text-slate-100 transition-[width] duration-200 dark:border-r dark:border-slate-800/80 dark:bg-slate-950 lg:flex",
              sidebarCollapsed ? "w-[68px]" : "w-60"
            )}
          >
            <div
              className={cn(
                "flex h-14 items-center border-b border-slate-800",
                sidebarCollapsed ? "justify-center px-2" : "justify-between pl-5 pr-3"
              )}
            >
              <Brand collapsed={sidebarCollapsed} />
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar ([)"
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )}
            </div>

            {sidebarCollapsed && (
              <div className="flex justify-center border-b border-slate-800/70 py-2">
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Expand sidebar"
                  title="Expand sidebar ([)"
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              </div>
            )}

            <NavList pathname={pathname} collapsed={sidebarCollapsed} />
            <AccountBlock email={email} pathname={pathname} collapsed={sidebarCollapsed} />
          </aside>

          {/* Desktop Topbar */}
          <Topbar pathname={pathname} />
        </>
      )}

      {showMobile && <MobileAppShell pathname={pathname} email={email} />}
    </>
  );
}
