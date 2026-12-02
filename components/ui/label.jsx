"use client";

import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cn } from "@/lib/utils";

const Label = React.forwardRef(({ className, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn("text-[13px] font-medium leading-none text-slate-800 peer-disabled:opacity-70 dark:text-slate-200", className)} {...props} />
));
Label.displayName = "Label";

/** Label + control + optional hint/error, wired together for accessibility. */
function Field({ label, htmlFor, hint, error, className, children }) {
  return (
    <div className={cn("min-w-0 w-full space-y-1.5", className)}>
      {label && <Label htmlFor={htmlFor}>{label}</Label>}
      {children}
      {error ? (
        <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export { Label, Field };
