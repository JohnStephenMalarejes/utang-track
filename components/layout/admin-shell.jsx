"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { CommandPalette } from "@/components/layout/command-palette";
import { useUI } from "@/components/layout/ui-provider";
import { triggerNewRoute } from "@/hooks/use-new-trigger";
import { cn } from "@/lib/utils";

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
}

export function AdminShell({ email, commandIndex, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const mainRef = useRef(null);
  const { sidebarCollapsed, toggleSidebar, togglePrivacy, setCommandOpen } = useUI();

  // Reset mobile scroll container to top when navigating between routes
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [pathname]);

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
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-pop dark:focus:bg-mint dark:focus:text-slate-950"
      >
        Skip to main content
      </a>
      <Sidebar email={email} />
      <CommandPalette index={commandIndex} />
      <main
        id="main-content"
        ref={mainRef}
        className="mx-auto w-full max-w-[1200px] px-4 pb-6 pt-5 max-lg:order-2 max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto max-lg:overflow-x-hidden max-lg:overscroll-y-contain sm:px-6 lg:px-8 lg:py-8"
      >
        {children}
      </main>
    </div>
  );
}
