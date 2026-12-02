"use client";

import { useEffect } from "react";
import { getConversations } from "@/services/chatService";
import { getMessages } from "@/services/messageService";
import { connectSocket, getOrCreateSocket } from "@/services/socket";
import { useAuthStore } from "@/store/authStore";
import {
  useChatStore,
  type MessageStatusUpdatePayload,
} from "@/store/chatStore";
import { usePresenceStore } from "@/store/presenceStore";
import { toast } from "@/store/toastStore";
import type { Conversation, LastMessageSummary } from "@/types/conversation";
import type { ChatMessage } from "@/types/message";

function getSenderId(sender: ChatMessage["sender"]): string {
  return typeof sender === "string" ? sender : sender._id;
}

export function useGlobalChatSocket(enabled: boolean) {
  const currentUserId = useAuthStore((state) => state.user?._id);

  useEffect(() => {
    if (!enabled || !currentUserId) return;

    const socket = getOrCreateSocket();
    let lostConnection = false;

    const onConnect = async () => {
      socket.emit("get_online_users");
      if (lostConnection) {
        lostConnection = false;
        toast.success("Reconnected", "Real-time connection restored.");
        try {
          const fresh = await getConversations();
          useChatStore.getState().setConversations(fresh);
        } catch (err) {
          console.error("Failed to sync conversations on reconnect:", err);
        }
      }
    };

    const onDisconnect = (reason: string) => {
      if (reason !== "io client disconnect") {
        lostConnection = true;
        toast.info("Connection lost", "Reconnecting to ChatSphere...");
      }
    };

    const onOnlineUsers = (payload: { userIds: string[] }) => {
      usePresenceStore.getState().setOnlineUsers(payload.userIds || []);
    };

    const onUserOnline = (payload: { userId: string }) => {
      if (payload?.userId) {
        usePresenceStore.getState().setUserOnline(payload.userId, true);
      }
    };

    const onUserOffline = (payload: { userId: string }) => {
      if (payload?.userId) {
        usePresenceStore.getState().setUserOnline(payload.userId, false);
      }
    };

    const onUserUpdated = (payload: {
      _id: string;
      name?: string;
      avatar?: string;
      bio?: string;
    }) => {
      if (payload?._id) {
        useChatStore.getState().updateParticipantProfile(payload);
      }
    };

    const onUserTyping = (payload: {
      conversationId: string;
      userId: string;
      userName?: string;
    }) => {
      if (payload?.conversationId && payload.userId !== currentUserId) {
        usePresenceStore.getState().addTypingUser(payload.conversationId, {
          userId: payload.userId,
          userName: payload.userName,
        });
      }
    };

    const onUserStopTyping = (payload: {
      conversationId: string;
      userId: string;
    }) => {
      if (payload?.conversationId && payload.userId) {
        usePresenceStore
          .getState()
          .removeTypingUser(payload.conversationId, payload.userId);
      }
    };

    const onConversationCreated = (conversation: Conversation) => {
      if (conversation?._id) {
        const existed = useChatStore
          .getState()
          .conversations.some((c) => c._id === conversation._id);
        useChatStore.getState().upsertConversation(conversation);
        if (!existed && conversation.type === "group") {
          toast.info(
            "Added to group",
            conversation.groupName || "You joined a new group chat.",
          );
        }
      }
    };

    const onConversationUpdated = (conversation: Conversation) => {
      if (conversation?._id) {
        useChatStore.getState().updateConversation(conversation);
      }
    };

    const onConversationRemoved = (payload: { conversationId: string }) => {
      if (payload?.conversationId) {
        useChatStore.getState().removeConversation(payload.conversationId);
        toast.info("Group access ended", "You were removed from the group.");
      }
    };

    const onNewMessage = async (message: ChatMessage) => {
      const store = useChatStore.getState();
      const exists = store.conversations.some(
        (c) => c._id === message.conversation,
      );

      store.addMessage(message, currentUserId);

      if (!exists) {
        try {
          const fresh = await getConversations();
          useChatStore.getState().setConversations(fresh);
        } catch (err) {
          console.error("Failed to sync new conversation:", err);
        }
      }

      if (getSenderId(message.sender) !== currentUserId) {
        socket.emit("message_delivered", {
          conversationId: message.conversation,
          messageId: message._id,
        });
      }
    };

    const onMessageDeleted = (payload: {
      conversationId: string;
      messageId: string;
      lastMessage: LastMessageSummary | null;
    }) => {
      if (payload?.conversationId && payload?.messageId) {
        useChatStore
          .getState()
          .removeMessage(
            payload.conversationId,
            payload.messageId,
            payload.lastMessage,
          );
      }
    };

    const onMessageStatusUpdated = (payload: MessageStatusUpdatePayload) => {
      if (payload?.conversationId && Array.isArray(payload.messageIds)) {
        useChatStore.getState().updateMessageStatus(payload);
      }
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("online_users", onOnlineUsers);
    socket.on("user_online", onUserOnline);
    socket.on("user_offline", onUserOffline);
    socket.on("user_updated", onUserUpdated);
    socket.on("user_typing", onUserTyping);
    socket.on("user_stop_typing", onUserStopTyping);
    socket.on("conversation_created", onConversationCreated);
    socket.on("conversation_updated", onConversationUpdated);
    socket.on("conversation_removed", onConversationRemoved);
    socket.on("new_message", onNewMessage);
    socket.on("message_deleted", onMessageDeleted);
    socket.on("message_status_updated", onMessageStatusUpdated);

    const onWindowFocus = () => {
      if (socket.connected) {
        socket.emit("get_online_users");
      }
    };

    window.addEventListener("focus", onWindowFocus);

    if (socket.connected) {
      socket.emit("get_online_users");
    } else {
      connectSocket();
    }

    return () => {
      window.removeEventListener("focus", onWindowFocus);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("online_users", onOnlineUsers);
      socket.off("user_online", onUserOnline);
      socket.off("user_offline", onUserOffline);
      socket.off("user_updated", onUserUpdated);
      socket.off("user_typing", onUserTyping);
      socket.off("user_stop_typing", onUserStopTyping);
      socket.off("conversation_created", onConversationCreated);
      socket.off("conversation_updated", onConversationUpdated);
      socket.off("conversation_removed", onConversationRemoved);
      socket.off("new_message", onNewMessage);
      socket.off("message_deleted", onMessageDeleted);
      socket.off("message_status_updated", onMessageStatusUpdated);
    };
  }, [enabled, currentUserId]);
}

export function useChatSocket(conversationId?: string) {
  const addMessage = useChatStore((state) => state.addMessage);
  const currentUserId = useAuthStore((state) => state.user?._id);

  useEffect(() => {
    if (!conversationId) return;

    const socket = getOrCreateSocket();
    let hasJoinedOnce = false;

    const handleNewMessage = (message: ChatMessage) => {
      if (message.conversation !== conversationId) return;
      addMessage(message, currentUserId);

      if (currentUserId && getSenderId(message.sender) !== currentUserId) {
        socket.emit("mark_messages_read", {
          conversationId,
          messageId: message._id,
        });
      }
    };

    const handleConnect = async () => {
      const isReconnect = hasJoinedOnce;
      hasJoinedOnce = true;

      socket.emit("join_conversation", { conversationId }, () => {
        socket.emit("mark_messages_read", { conversationId });
      });

      if (isReconnect) {
        try {
          const result = await getMessages(conversationId, 1, 20);
          useChatStore.getState().mergeMessages(result.messages);
        } catch (err) {
          console.error("Failed to sync messages on reconnect:", err);
        }
      }
    };

    socket.on("connect", handleConnect);
    socket.on("new_message", handleNewMessage);

    if (socket.connected) {
      handleConnect();
    } else {
      connectSocket();
    }

    return () => {
      socket.emit("leave_conversation", { conversationId });
      socket.off("connect", handleConnect);
      socket.off("new_message", handleNewMessage);
    };
  }, [conversationId, currentUserId, addMessage]);
}
