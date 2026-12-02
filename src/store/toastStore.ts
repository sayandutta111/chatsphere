import { create } from "zustand";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastState {
  toasts: ToastItem[];
  addToast: (
    toast: Omit<ToastItem, "id"> & { duration?: number },
  ) => string;
  removeToast: (id: string) => void;
}

const DEFAULT_DURATION_MS = 3500;
const MAX_VISIBLE_TOASTS = 4;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],

  addToast: ({ duration = DEFAULT_DURATION_MS, ...item }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    set((state) => ({
      toasts: [...state.toasts, { ...item, id }].slice(-MAX_VISIBLE_TOASTS),
    }));

    if (duration > 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, duration);
    }

    return id;
  },

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

export const toast = {
  success: (title: string, description?: string, duration?: number) =>
    useToastStore.getState().addToast({
      type: "success",
      title,
      description,
      duration,
    }),

  error: (title: string, description?: string, duration?: number) =>
    useToastStore.getState().addToast({
      type: "error",
      title,
      description,
      duration: duration ?? 4500,
    }),

  info: (title: string, description?: string, duration?: number) =>
    useToastStore.getState().addToast({
      type: "info",
      title,
      description,
      duration,
    }),
};
