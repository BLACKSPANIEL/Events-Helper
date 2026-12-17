"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const skeleton = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "animate-pulse rounded-md bg-surface-hover",
      className
    )}
    {...props}
  />
));
skeleton.displayName = "Skeleton";

export { skeleton as Skeleton };
