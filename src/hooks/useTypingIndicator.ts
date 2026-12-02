"use client";

import { useEffect } from "react";
import { usePresenceStore } from "@/store/presenceStore";

const EMPTY_TYPING: never[] = [];

export function useTypingIndicator(conversationId: string) {
  const typingUsers = usePresenceStore(
    (state) => state.typingByConversation[conversationId] || EMPTY_TYPING,
  );

  useEffect(() => {
    return () => {
      usePresenceStore.getState().clearConversationTyping(conversationId);
    };
  }, [conversationId]);

  return typingUsers;
}
