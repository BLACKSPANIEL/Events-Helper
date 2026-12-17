"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const accordion = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("space-y-1 border border-border rounded-xl", className)}
    {...props}
  />
));
accordion.displayName = "Accordion";

const accordionItem = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("border-b border-border last:border-b-0", className)}
    {...props}
  />
));
accordionItem.displayName = "AccordionItem";

const accordionTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, ...props }, ref) => (
  <button
    ref={ref}
    className={cn(
      "flex w-full items-center justify-between py-4 text-sm font-medium transition-all",
      className
    )}
    {...props}
  />
));
accordionTrigger.displayName = "AccordionTrigger";

const accordionContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => (
  <div ref={ref} className={cn("py-4 text-sm text-muted", className)} {...props}>
    {children}
  </div>
));
accordionContent.displayName = "AccordionContent";

export {
  accordion as Accordion,
  accordionItem as AccordionItem,
  accordionTrigger as AccordionTrigger,
  accordionContent as AccordionContent,
};
