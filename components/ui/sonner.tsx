"use client";

import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      // Top centre: the bottom edge holds the wizard footer, the publish bar and the mobile tab bar.
      position="top-center"
      offset={16}
      toastOptions={{
        classNames: {
          toast: "!rounded-control !border-0 !bg-surface !text-ink !shadow-float !font-sans",
          description: "!text-ink-muted",
          actionButton: "!bg-sambal !text-white",
        },
      }}
      {...props}
    />
  );
}
