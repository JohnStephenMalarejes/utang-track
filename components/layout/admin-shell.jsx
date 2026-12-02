"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { CommandPalette } from "@/components/layout/command-palette";
import { useUI } from "@/components/layout/ui-provider";
import { triggerNewRoute } from "@/hooks/use-new-trigger";
import { cn, haptic } from "@/lib/utils";

const PULL_THRESHOLD = 62;

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
}

export function AdminShell({ email, commandIndex, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const mainRef = useRef(null);
  const pullGestureRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const [, startRefreshTransition] = useTransition();
  const [pullDistance, setPullDistance] = useState(0);
  const [pullDragging, setPullDragging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { sidebarCollapsed, toggleSidebar, togglePrivacy, setCommandOpen } = useUI();

  // Reset mobile scroll container to top when navigating between routes
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    setPullDistance(0);
    setPullDragging(false);
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  // Global keyboard shortcuts (Cmd/Ctrl+K, [, Shift+P, N, P)
  useEffect(() => {
    function onKeyDown(e) {
      // Cmd/Ctrl+K always opens Command Palette
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((open) => !open);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      // Don't fire single-key shortcuts when a modal/dialog is open
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;

      if (e.key === "/") {
        e.preventDefault();
        setCommandOpen(true);
      } else if (e.key === "[") {
        e.preventDefault();
        toggleSidebar();
      } else if (e.shiftKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        togglePrivacy();
      } else if (!e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        triggerNewRoute(router, pathname, "/expenses", "expense");
      } else if (!e.shiftKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        triggerNewRoute(router, pathname, "/payments", "payment");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pathname, router, setCommandOpen, togglePrivacy, toggleSidebar]);

  function handleTouchStart(e) {
    if (typeof window === "undefined" || window.innerWidth >= 1024) return;
    if (refreshing || e.touches.length !== 1) return;
    if (!mainRef.current || mainRef.current.scrollTop > 0) return;
    if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;

    const t = e.touches[0];
    pullGestureRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      locked: null,
      crossed: false,
    };
  }

  function handleTouchMove(e) {
    const g = pullGestureRef.current;
    if (!g || e.touches.length !== 1) return;
    if (mainRef.current && mainRef.current.scrollTop > 0) {
      pullGestureRef.current = null;
      setPullDragging(false);
      setPullDistance(0);
      return;
    }

    const t = e.touches[0];
    const dx = t.clientX - g.startX;
    const dy = t.clientY - g.startY;

    if (g.locked === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.locked = dy > 8 && dy > Math.abs(dx) * 1.35 ? "pull" : "ignore";
    }

    if (g.locked !== "pull") return;

    const damped = Math.min(92, Math.max(0, (dy - 8) * 0.45));
    if (damped >= PULL_THRESHOLD && !g.crossed) {
      g.crossed = true;
      haptic("medium");
    } else if (damped < PULL_THRESHOLD && g.crossed) {
      g.crossed = false;
    }
    setPullDragging(true);
    setPullDistance(damped);
  }

  function handleTouchEnd() {
    const g = pullGestureRef.current;
    pullGestureRef.current = null;
    setPullDragging(false);

    if (g?.locked === "pull" && pullDistance >= PULL_THRESHOLD && !refreshing) {
      setRefreshing(true);
      setPullDistance(46);
      startRefreshTransition(() => {
        router.refresh();
      });
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        haptic("success");
        setRefreshing(false);
        setPullDistance(0);
      }, 650);
    } else if (!refreshing) {
      setPullDistance(0);
    }
  }

  const showPullPill = refreshing || pullDistance > 6;
  const pullProgress = Math.min(1, pullDistance / PULL_THRESHOLD);

  return (
    <div
      data-admin-shell="true"
      className={cn(
        "bg-canvas transition-[padding] duration-200 dark:bg-slate-950 max-lg:fixed max-lg:inset-0 max-lg:flex max-lg:flex-col max-lg:overflow-hidden md:bg-slate-50 lg:min-h-dvh",
        sidebarCollapsed ? "lg:pl-[68px]" : "lg:pl-60"
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-3.5 py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-pop dark:focus:bg-mint dark:focus:text-slate-950"
      >
        Skip to main content
      </a>
      <Sidebar email={email} />
      <CommandPalette index={commandIndex} />
      <main
        id="main-content"
        ref={mainRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="mx-auto w-full max-w-[1200px] px-4 pt-5 max-lg:order-2 max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto max-lg:overflow-x-hidden max-lg:overscroll-y-contain max-lg:pb-[calc(env(safe-area-inset-bottom)+96px)] sm:px-6 lg:px-8 lg:py-8"
      >
        {/* Mobile Pull-to-Refresh Liquid Glass indicator */}
        <div
          aria-live="polite"
          className="pointer-events-none sticky top-0 z-20 flex h-0 justify-center overflow-visible lg:hidden"
        >
          <div
            style={{
              transform: `translate3d(0, ${showPullPill ? Math.min(28, pullDistance * 0.42) : -32}px, 0) scale(${showPullPill ? 0.92 + pullProgress * 0.08 : 0.85})`,
              opacity: showPullPill ? Math.min(1, Math.max(refreshing ? 1 : 0, pullProgress * 1.15)) : 0,
              transition: pullDragging ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease",
            }}
            className="liquid-glass inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-[12px] font-medium text-ink"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5 text-mint-deep", refreshing && "animate-spin")}
              style={!refreshing ? { transform: `rotate(${Math.round(pullProgress * 220)}deg)` } : undefined}
              strokeWidth={2.2}
            />
            <span>{refreshing ? "Syncing ledger…" : pullProgress >= 1 ? "Release to sync" : "Pull to sync"}</span>
          </div>
        </div>

        <div key={pathname} className="page-enter">
          {children}
        </div>
      </main>
    </div>
  );
}
