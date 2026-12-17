"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import * as FormPrimitive from "@radix-ui/react-form";

const Form = FormPrimitive.Root;
const FormField = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof FormPrimitive.Field> & {
    label?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    required?: boolean;
  }
>(({ label, placeholder, hint, error, required, className, ...props }, ref) => {
  return (
    <div ref={ref} className={cn("space-y-2", className)}>
      {label && (
        <label className="text-sm font-medium text-secondary-text">
          {label}{required ? <span className="text-danger ml-1">*</span> : null}
        </label>
      )}
      <input
        placeholder={placeholder}
        className={cn(
          "flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          error && "border-danger focus-visible:ring-danger"
        )}
        {...props}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
});
FormField.displayName = "FormField";

export { Form, FormField };
