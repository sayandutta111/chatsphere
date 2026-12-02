import { create } from "zustand";

export interface TypingUser {
  userId: string;
  userName?: string;
}

interface PresenceState {
  onlineUserIds: string[];
  hasSynced: boolean;
  typingByConversation: Record<string, TypingUser[]>;

  setOnlineUsers: (userIds: string[]) => void;
  setUserOnline: (userId: string, isOnline: boolean) => void;
  setHasSynced: (value: boolean) => void;
  addTypingUser: (conversationId: string, user: TypingUser) => void;
  removeTypingUser: (conversationId: string, userId: string) => void;
  clearConversationTyping: (conversationId: string) => void;
  reset: () => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  onlineUserIds: [],
  hasSynced: false,
  typingByConversation: {},

  setOnlineUsers: (onlineUserIds) => set({ onlineUserIds, hasSynced: true }),

  setHasSynced: (hasSynced) => set({ hasSynced }),

  setUserOnline: (userId, isOnline) =>
    set((state) => {
      const next = new Set(state.onlineUserIds);
      if (isOnline) {
        next.add(userId);
        return { onlineUserIds: Array.from(next), hasSynced: true };
      }

      next.delete(userId);
      const nextTyping = { ...state.typingByConversation };
      for (const convId of Object.keys(nextTyping)) {
        nextTyping[convId] = nextTyping[convId].filter(
          (item) => item.userId !== userId,
        );
      }

      return {
        onlineUserIds: Array.from(next),
        hasSynced: true,
        typingByConversation: nextTyping,
      };
    }),

  addTypingUser: (conversationId, user) =>
    set((state) => {
      const current = state.typingByConversation[conversationId] || [];
      if (current.some((item) => item.userId === user.userId)) {
        return state;
      }
      return {
        typingByConversation: {
          ...state.typingByConversation,
          [conversationId]: [...current, user],
        },
      };
    }),

  removeTypingUser: (conversationId, userId) =>
    set((state) => {
      const current = state.typingByConversation[conversationId];
      if (!current || current.length === 0) return state;
      return {
        typingByConversation: {
          ...state.typingByConversation,
          [conversationId]: current.filter((item) => item.userId !== userId),
        },
      };
    }),

  clearConversationTyping: (conversationId) =>
    set((state) => {
      if (!state.typingByConversation[conversationId]) return state;
      const next = { ...state.typingByConversation };
      delete next[conversationId];
      return { typingByConversation: next };
    }),

  reset: () =>
    set({ onlineUserIds: [], hasSynced: false, typingByConversation: {} }),
}));

export function resolveUserOnline(
  userId: string | undefined,
  onlineUserIds: string[],
  hasSynced: boolean,
  fallbackIsOnline?: boolean,
): boolean {
  if (!userId) return false;
  if (hasSynced) {
    return onlineUserIds.includes(userId);
  }
  return Boolean(fallbackIsOnline);
}
