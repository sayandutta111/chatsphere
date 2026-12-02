"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore, type ToastType } from "@/store/toastStore";

const STYLE_BY_TYPE: Record<
  ToastType,
  { border: string; iconWrap: string; icon: typeof CheckCircle2 }
> = {
  success: {
    border: "border-emerald-500/30",
    iconWrap: "bg-emerald-500/15 text-emerald-400",
    icon: CheckCircle2,
  },
  error: {
    border: "border-red-500/30",
    iconWrap: "bg-red-500/15 text-red-400",
    icon: AlertCircle,
  },
  info: {
    border: "border-violet-500/30",
    iconWrap: "bg-violet-500/15 text-violet-300",
    icon: Info,
  },
};

export default function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const removeToast = useToastStore((state) => state.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5"
    >
      {toasts.map((item) => {
        const config = STYLE_BY_TYPE[item.type];
        const Icon = config.icon;
        const isClickable = typeof item.onClick === "function";

        return (
          <div
            key={item.id}
            role={item.type === "error" ? "alert" : "status"}
            onClick={() => {
              if (item.onClick) {
                item.onClick();
                removeToast(item.id);
              }
            }}
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border ${config.border} bg-[#141829]/95 p-3.5 text-white shadow-2xl shadow-black/50 backdrop-blur-xl transition-all ${
              isClickable ? "cursor-pointer hover:border-violet-400/60" : ""
            }`}
          >
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${config.iconWrap}`}
            >
              <Icon size={17} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {item.title}
              </p>
              {item.description && (
                <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-300">
                  {item.description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeToast(item.id);
              }}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
