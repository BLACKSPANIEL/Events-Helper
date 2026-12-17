"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const table = React.forwardRef<
  HTMLTableElement,
  React.ComponentPropsWithoutRef<"table">
>(({ className, ...props }, ref) => (
  <div className="w-full overflow-auto">
    <table
      ref={ref}
      className={cn("w-full caption-bottom text-sm", className)}
      {...props}
    />
  </div>
));
table.displayName = "Table";

const tableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.ComponentPropsWithoutRef<"thead">
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn(
      "[&_tr]:border-b [&_tr]:text-muted [&_tr]:first-child:[&_th]:rounded-tl-lg [&_tr]:last-child:[&_th]:rounded-tr-lg",
      className
    )}
    {...props}
  />
));
tableHeader.displayName = "TableHeader";

const tableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.ComponentPropsWithoutRef<"tbody">
>(({ className, ...props }, ref) => (
  <tbody
    ref={ref}
    className={cn(
      "[&_tr:last-child]:border-0",
      className
    )}
    {...props}
  />
));
tableBody.displayName = "TableBody";

const tableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.ComponentPropsWithoutRef<"tfoot">
>(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn(
      "border-t [&_tr]:first-child:[&_td]:rounded-bl-lg [&_tr]:last-child:[&_td]:rounded-br-lg",
      className
    )}
    {...props}
  />
));
tableFooter.displayName = "TableFooter";

const tableRow = React.forwardRef<
  HTMLTableRowElement,
  React.ComponentPropsWithoutRef<"tr">
>(({ className, ...props }, ref) => (
  <tr
    ref={ref}
    className={cn(
      "border-b border-border transition-colors hover:bg-surface-hover/50 data-[state=selected]:bg-primary/10",
      className
    )}
    {...props}
  />
));
tableRow.displayName = "TableRow";

const tableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ComponentPropsWithoutRef<"th">
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      "h-12 px-4 text-left align-middle font-medium text-muted",
      className
    )}
    {...props}
  />
));
tableHead.displayName = "TableHead";

const tableCell = React.forwardRef<
  HTMLTableCellElement,
  React.ComponentPropsWithoutRef<"td">
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn("p-4 align-middle", className)}
    {...props}
  />
));
tableCell.displayName = "TableCell";

const tableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.ComponentPropsWithoutRef<"caption">
>(({ className, ...props }, ref) => (
  <caption
    ref={ref}
    className={cn("mt-4 text-sm text-muted", className)}
    {...props}
  />
));
tableCaption.displayName = "TableCaption";

export {
  table as Table,
  tableHeader as TableHeader,
  tableBody as TableBody,
  tableFooter as TableFooter,
  tableRow as TableRow,
  tableHead as TableHead,
  tableCell as TableCell,
  tableCaption as TableCaption,
};
