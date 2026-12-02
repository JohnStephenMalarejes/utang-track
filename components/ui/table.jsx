"use client";

import * as React from "react";
import { Rows2, Rows4 } from "lucide-react";
import { useUI } from "@/components/layout/ui-provider";
import { cn } from "@/lib/utils";

const Table = React.forwardRef(({ className, containerClassName, ...props }, ref) => (
  <div className={cn("relative w-full overflow-x-auto max-h-[70vh] overflow-y-auto", containerClassName)}>
    <table ref={ref} className={cn("w-full caption-bottom text-[13px] text-slate-900 dark:text-slate-100", className)} {...props} />
  </div>
));
Table.displayName = "Table";

const TableHeader = React.forwardRef(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn(
      "sticky top-0 z-10 bg-slate-50/95 backdrop-blur-sm dark:bg-slate-900/95 [&_tr]:border-b [&_tr]:border-slate-200 dark:[&_tr]:border-slate-800",
      className
    )}
    {...props}
  />
));
TableHeader.displayName = "TableHeader";

const TableBody = React.forwardRef(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn("[&_tr:last-child]:border-0", className)} {...props} />
));
TableBody.displayName = "TableBody";

const TableFooter = React.forwardRef(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn("border-t border-slate-200 bg-slate-50 font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-100", className)}
    {...props}
  />
));
TableFooter.displayName = "TableFooter";

const TableRow = React.forwardRef(({ className, ...props }, ref) => (
  <tr ref={ref} className={cn("border-b border-slate-200 transition-colors hover:bg-slate-50/80 dark:border-slate-800 dark:hover:bg-slate-800/40", className)} {...props} />
));
TableRow.displayName = "TableRow";

const TableHead = React.forwardRef(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      "h-9 whitespace-nowrap px-4 text-left align-middle text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-600 dark:text-slate-400 [[data-density=compact]_&]:h-7 [[data-density=compact]_&]:px-3",
      className
    )}
    {...props}
  />
));
TableHead.displayName = "TableHead";

const TableCell = React.forwardRef(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      "px-4 py-2.5 align-middle text-slate-900 transition-[padding] duration-150 dark:text-slate-100 [[data-density=compact]_&]:px-3 [[data-density=compact]_&]:py-1.5 [[data-density=compact]_&]:text-[12.5px]",
      className
    )}
    {...props}
  />
));
TableCell.displayName = "TableCell";

/** Compact / Comfortable table density toggle for desktop table toolbars. */
function DensityToggle({ className }) {
  const { tableDensity, toggleTableDensity } = useUI();
  const compact = tableDensity === "compact";
  return (
    <button
      type="button"
      onClick={toggleTableDensity}
      aria-pressed={compact}
      title={compact ? "Switch to comfortable row spacing" : "Switch to compact row spacing"}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
        className
      )}
    >
      {compact ? <Rows2 className="h-3.5 w-3.5" /> : <Rows4 className="h-3.5 w-3.5" />}
      <span>{compact ? "Comfortable" : "Compact"}</span>
    </button>
  );
}

export { Table, TableHeader, TableBody, TableFooter, TableRow, TableHead, TableCell, DensityToggle };
