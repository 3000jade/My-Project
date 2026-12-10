"use client";

import { Toaster as Sonner } from "sonner";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react";

const Toaster = ({ ...props }) => {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      closeButton
      className="toaster group font-sans"
      icons={{
        success: <CircleCheckIcon className="size-4 text-emerald-600" />,
        info: <InfoIcon className="size-4 text-primary" />,
        warning: <TriangleAlertIcon className="size-4 text-amber-600" />,
        error: <OctagonXIcon className="size-4 text-red-600" />,
        loading: <Loader2Icon className="size-4 text-primary motion-safe:animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            "group toast bg-surface text-on-surface border border-outline rounded-xl shadow-md px-4 py-3 flex items-start gap-3 font-sans",
          title: "text-sm font-semibold text-on-surface leading-snug",
          description: "text-xs text-on-surface-variant leading-relaxed mt-0.5",
          actionButton:
            "bg-primary text-white text-xs font-semibold px-3 py-1.5 rounded-lg hover:bg-primary-hover",
          cancelButton:
            "bg-surface-variant text-on-surface text-xs font-medium px-3 py-1.5 rounded-lg",
          closeButton:
            "bg-surface border border-outline text-on-surface-variant hover:text-on-surface hover:bg-surface-variant rounded-full",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
