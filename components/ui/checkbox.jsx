"use client";

import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const Checkbox = React.forwardRef(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      "peer inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-[1.5px] border-slate-400 shadow-sm transition-colors hover:border-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=unchecked]:bg-white data-[state=checked]:border-ink data-[state=checked]:bg-ink data-[state=checked]:text-white dark:border-slate-500 dark:hover:border-slate-400 dark:data-[state=unchecked]:bg-slate-800/90 dark:data-[state=checked]:border-mint dark:data-[state=checked]:bg-mint dark:data-[state=checked]:text-slate-950 md:h-4 md:w-4 md:rounded-[4px]",
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
      <Check className="h-3.5 w-3.5 md:h-3 md:w-3" strokeWidth={3.2} />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = "Checkbox";

export { Checkbox };
