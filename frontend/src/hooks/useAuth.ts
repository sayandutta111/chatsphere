"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

interface UseAuthOptions {
  requireAuth?: boolean;
  redirectIfAuthenticated?: boolean;
}

export function useAuth(options: UseAuthOptions = {}) {
  const { requireAuth = false, redirectIfAuthenticated = false } = options;
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      if (isInitialized) {
        if (requireAuth && !user) {
          router.replace("/login");
        } else if (redirectIfAuthenticated && user) {
          router.replace("/chat");
        }
        return;
      }

      const store = useAuthStore.getState();
      store.setLoading(true);

      try {
        const response = await getCurrentUser();
        if (!active) return;
        store.setUser(response.user);
        if (redirectIfAuthenticated && response.user) {
          router.replace("/chat");
        }
      } catch {
        if (!active) return;
        store.logout();
        if (requireAuth) {
          router.replace("/login");
        }
      } finally {
        if (active) {
          useAuthStore.getState().setLoading(false);
        }
      }
    };

    verifySession();

    return () => {
      active = false;
    };
  }, [isInitialized, user, requireAuth, redirectIfAuthenticated, router]);

  return {
    user,
    isLoading: !isInitialized || isLoading,
    isAuthenticated: Boolean(user),
  };
}
