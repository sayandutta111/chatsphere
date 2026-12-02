"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useEffect } from "react";

import { useAuth } from "@/hooks/useAuth";
import { useGlobalChatSocket } from "@/hooks/useChatSocket";
import { getConversations } from "@/services/chatService";
import { useChatStore } from "@/store/chatStore";
import { useUiStore } from "@/store/uiStore";
import ChatSidebar from "./ChatSidebar";
import ChatWelcome from "./ChatWelcome";
import ChatWindow from "./ChatWindow";
import ConversationList from "./ConversationList";
import GroupInfoPanel from "./GroupInfoPanel";
import NewConversationModal from "./NewConversationModal";

export default function ChatDashboard() {
  const { isLoading: authLoading, isAuthenticated } = useAuth({
    requireAuth: true,
  });

  const conversations = useChatStore((state) => state.conversations);
  const selectedConversation = useChatStore(
    (state) => state.selectedConversation,
  );
  const isGroupInfoOpen = useUiStore((state) => state.isGroupInfoOpen);

  useGlobalChatSocket(isAuthenticated);

  useEffect(() => {
    const totalUnread = conversations.reduce(
      (sum, conv) => sum + (conv.unreadCount || 0),
      0,
    );
    document.title =
      totalUnread > 0
        ? `(${totalUnread}) ChatSphere | Modern Messaging`
        : "ChatSphere | Modern Messaging";

    return () => {
      document.title = "ChatSphere | Modern Messaging";
    };
  }, [conversations]);

  const loadConversations = useCallback(async () => {
    const store = useChatStore.getState();
    try {
      store.setLoading(true);
      store.setError(null);
      const list = await getConversations();
      store.setConversations(list);
    } catch (error) {
      console.error("Failed to load conversations:", error);
      store.setError("Unable to load conversations. Please try again.");
    } finally {
      store.setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
    }
  }, [isAuthenticated, loadConversations]);

  if (authLoading || !isAuthenticated) {
    return (
      <main className="flex h-dvh items-center justify-center bg-[#0E1220] text-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={28} className="animate-spin text-violet-400" />
          <p className="text-sm text-slate-400">Loading your workspace...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex h-dvh overflow-hidden bg-[#0E1220] text-white">
      <div className={`${selectedConversation ? "hidden md:flex" : "flex"}`}>
        <ChatSidebar />
      </div>

      <div className="flex min-w-0 flex-1">
        <div
          className={`min-w-0 ${
            selectedConversation ? "hidden md:flex" : "flex flex-1 md:flex-none"
          }`}
        >
          <ConversationList onRetry={loadConversations} />
        </div>

        <section
          className={`min-w-0 flex-1 ${
            selectedConversation ? "flex" : "hidden md:flex"
          }`}
        >
          {selectedConversation ? (
            <ChatWindow
              key={selectedConversation._id}
              conversation={selectedConversation}
              onBack={() => {
                useUiStore.getState().setGroupInfoOpen(false);
                useChatStore.getState().selectConversation(null);
              }}
            />
          ) : (
            <ChatWelcome />
          )}
        </section>

        {selectedConversation?.type === "group" && isGroupInfoOpen && (
          <GroupInfoPanel
            key={selectedConversation._id}
            conversation={selectedConversation}
          />
        )}
      </div>

      <NewConversationModal />
    </main>
  );
}
