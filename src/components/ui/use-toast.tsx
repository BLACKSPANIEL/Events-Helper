"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import * as ToastPrimitives from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { ToastProvider, ToastViewport } from "@/components/ui/toaster";

const TOAST_LIMIT = 1;
const TOAST_REMOVE_DELAY = 1000000;

type ToastAction = {
  label: string;
  onClick?: () => void;
};

type Toast = {
  id: string;
  title?: string;
  description?: string;
  action?: ToastAction;
  variant?: "default" | "destructive";
};

type ToastProps = Toast & {
  className?: string;
};

const Action = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, ...props }, ref) => (
  <button
    ref={ref}
    className={cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 px-4 py-2",
      className
    )}
    {...props}
  />
));
Action.displayName = "ToastAction";

const Close = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, ...props }, ref) => (
  <button
    ref={ref}
    className={cn(
      "inline-flex items-center justify-center rounded-md p-1 text-danger",
      className
    )}
    {...props}
  >
    <span className="sr-only">Закрыть</span>
    <X className="h-4 w-4" />
  </button>
));
Close.displayName = "ToastClose";

const Toast = React.forwardRef<
  HTMLLIElement,
  ToastProps
>(({ className, variant, ...props }, ref) => {
  return (
    <ToastPrimitives.Root
      ref={ref}
      className={cn(
        "relative w-full overflow-hidden border border-border bg-card p-4 text-primary-text",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full data-[state=closed]:pointer-events-none sm:rounded-lg",
        className
      )}
      {...props}
    >
      <div className="grid grid-cols-4 items-start gap-4">
        <div className="col-span-2">
          <ToastPrimitives.Title className="text-sm font-semibold" />
          <ToastPrimitives.Description className="text-sm text-muted" />
        </div>
        <div className="col-span-2 items-end self-end text-right text-muted">
          <ToastPrimitives.Action altText="Действие" />
          <ToastPrimitives.Close className="ml-auto" />
        </div>
      </div>
    </ToastPrimitives.Root>
  );
});
Toast.displayName = "Toast";

let count = 0;

function genId() {
  return (count++).toString();
}

type ToastActionElement = React.ReactElement<typeof Action>;

type State = {
  [id: string]: {
    toast: Toast;
  };
};

export function useToast() {
  const [state, setState] = React.useState<State>({});

  const toast = ({ ...props }: Toast) => {
    const id = genId();

    const update = (props: Toast) =>
      setState((old) => ({ ...old, [id]: { ...old[id], ...props } }));

    const dismiss = () =>
      setState((old) => {
        const { [id]: _, ...rest } = old;
        return rest;
      });

    React.useEffect(() => {
      setState((old) => ({
        ...old,
        [id]: {
          toast: {
            id,
            title: "",
            description: "",
            action: undefined,
            variant: "default",
            ...props,
          },
        },
      }));
    }, []);

    React.useEffect(() => {
      const timer = setTimeout(() => dismiss(), TOAST_REMOVE_DELAY);
      return () => clearTimeout(timer);
    }, []);

    return { id, dismiss, update };
  };

  return {
    toast,
    toasts: Object.values(state),
  };
}

export { Action, Close, Toast, TOAST_LIMIT };
