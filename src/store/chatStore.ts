import { create } from "zustand";
import type { Conversation, LastMessageSummary } from "@/types/conversation";
import type { ChatMessage } from "@/types/message";

export interface MessageStatusUpdatePayload {
  conversationId: string;
  messageIds: string[];
  readByUserId?: string;
  deliveredToUserId?: string;
}

interface ChatState {
  conversations: Conversation[];
  selectedConversation: Conversation | null;
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;

  setConversations: (items: Conversation[]) => void;
  upsertConversation: (item: Conversation) => void;
  updateConversation: (item: Conversation) => void;
  removeConversation: (conversationId: string) => void;
  selectConversation: (item: Conversation | null) => void;
  markConversationRead: (conversationId: string) => void;
  setMessages: (items: ChatMessage[]) => void;
  prependMessages: (items: ChatMessage[]) => void;
  mergeMessages: (items: ChatMessage[]) => void;
  addMessage: (message: ChatMessage, currentUserId?: string) => void;
  updateParticipantProfile: (profile: {
    _id: string;
    name?: string;
    avatar?: string;
    bio?: string;
  }) => void;
  removeMessage: (
    conversationId: string,
    messageId: string,
    lastMessage: LastMessageSummary | null,
  ) => void;
  updateMessageStatus: (payload: MessageStatusUpdatePayload) => void;
  setLoading: (value: boolean) => void;
  setError: (value: string | null) => void;
  reset: () => void;
}

function getSenderId(sender: ChatMessage["sender"]): string {
  return typeof sender === "string" ? sender : sender._id;
}

export const useChatStore = create<ChatState>((set) => ({
  conversations: [],
  selectedConversation: null,
  messages: [],
  isLoading: false,
  error: null,

  setConversations: (conversations) => set({ conversations }),

  upsertConversation: (conversation) =>
    set((state) => {
      const existing = state.conversations.find(
        (item) => item._id === conversation._id,
      );
      const merged: Conversation = existing
        ? { ...conversation, unreadCount: existing.unreadCount ?? conversation.unreadCount ?? 0 }
        : conversation;

      const others = state.conversations.filter(
        (item) => item._id !== conversation._id,
      );

      return {
        conversations: [merged, ...others],
        selectedConversation:
          state.selectedConversation?._id === conversation._id
            ? merged
            : state.selectedConversation,
      };
    }),

  updateConversation: (conversation) =>
    set((state) => ({
      conversations: state.conversations.map((item) =>
        item._id === conversation._id
          ? { ...conversation, unreadCount: item.unreadCount ?? 0 }
          : item,
      ),
      selectedConversation:
        state.selectedConversation?._id === conversation._id
          ? { ...conversation, unreadCount: 0 }
          : state.selectedConversation,
    })),

  removeConversation: (conversationId) =>
    set((state) => ({
      conversations: state.conversations.filter(
        (item) => item._id !== conversationId,
      ),
      selectedConversation:
        state.selectedConversation?._id === conversationId
          ? null
          : state.selectedConversation,
      messages:
        state.selectedConversation?._id === conversationId
          ? []
          : state.messages,
    })),

  selectConversation: (selectedConversation) =>
    set((state) => ({
      selectedConversation: selectedConversation
        ? { ...selectedConversation, unreadCount: 0 }
        : null,
      messages: [],
      conversations: selectedConversation
        ? state.conversations.map((c) =>
            c._id === selectedConversation._id ? { ...c, unreadCount: 0 } : c,
          )
        : state.conversations,
    })),

  markConversationRead: (conversationId) =>
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c._id === conversationId ? { ...c, unreadCount: 0 } : c,
      ),
    })),

  setMessages: (messages) => set({ messages }),

  prependMessages: (olderMessages) =>
    set((state) => {
      const existingIds = new Set(state.messages.map((m) => m._id));
      const uniqueOlder = olderMessages.filter((m) => !existingIds.has(m._id));

      if (uniqueOlder.length === 0) {
        return state;
      }

      return {
        messages: [...uniqueOlder, ...state.messages],
      };
    }),

  mergeMessages: (incoming) =>
    set((state) => {
      const byId = new Map(state.messages.map((m) => [m._id, m]));
      for (const msg of incoming) {
        byId.set(msg._id, msg);
      }
      const merged = Array.from(byId.values()).sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      return { messages: merged };
    }),

  updateParticipantProfile: (profile) =>
    set((state) => {
      const patchConv = (conv: Conversation): Conversation => ({
        ...conv,
        participants: conv.participants.map((p) =>
          p._id === profile._id
            ? {
                ...p,
                name: profile.name ?? p.name,
                avatar: profile.avatar ?? p.avatar,
                bio: profile.bio ?? p.bio,
              }
            : p,
        ),
      });

      return {
        conversations: state.conversations.map(patchConv),
        selectedConversation: state.selectedConversation
          ? patchConv(state.selectedConversation)
          : null,
      };
    }),

  addMessage: (message, currentUserId) =>
    set((state) => {
      const isSelected = state.selectedConversation?._id === message.conversation;
      const alreadyInMessages = state.messages.some(
        (item) => item._id === message._id,
      );

      const nextMessages =
        isSelected && !alreadyInMessages
          ? [...state.messages, message]
          : state.messages;

      const targetConv = state.conversations.find(
        (c) => c._id === message.conversation,
      );

      if (!targetConv) {
        return { messages: nextMessages };
      }

      const isFromOther =
        currentUserId && getSenderId(message.sender) !== currentUserId;
      const shouldIncrementUnread =
        !isSelected &&
        isFromOther &&
        targetConv.lastMessage?._id !== message._id;

      const updatedConv: Conversation = {
        ...targetConv,
        lastMessage: {
          _id: message._id,
          content: message.content,
          sender: message.sender,
          messageType: message.messageType,
          attachment: message.attachment,
          createdAt: message.createdAt,
        },
        lastMessageAt: message.createdAt,
        unreadCount: isSelected
          ? 0
          : (targetConv.unreadCount || 0) + (shouldIncrementUnread ? 1 : 0),
      };

      const remaining = state.conversations.filter(
        (c) => c._id !== message.conversation,
      );

      return {
        messages: nextMessages,
        conversations: [updatedConv, ...remaining],
      };
    }),

  removeMessage: (conversationId, messageId, lastMessage) =>
    set((state) => ({
      messages:
        state.selectedConversation?._id === conversationId
          ? state.messages.filter((m) => m._id !== messageId)
          : state.messages,
      conversations: state.conversations.map((c) =>
        c._id === conversationId
          ? {
              ...c,
              lastMessage,
              lastMessageAt: lastMessage?.createdAt ?? c.lastMessageAt,
            }
          : c,
      ),
    })),

  updateMessageStatus: ({
    conversationId,
    messageIds,
    readByUserId,
    deliveredToUserId,
  }) =>
    set((state) => {
      if (state.selectedConversation?._id !== conversationId) {
        return state;
      }

      const targetIds = new Set(messageIds);

      return {
        messages: state.messages.map((msg) => {
          if (!targetIds.has(msg._id)) return msg;

          const nextReadBy =
            readByUserId && !(msg.readBy || []).includes(readByUserId)
              ? [...(msg.readBy || []), readByUserId]
              : msg.readBy;

          const nextDeliveredTo =
            deliveredToUserId &&
            !(msg.deliveredTo || []).includes(deliveredToUserId)
              ? [...(msg.deliveredTo || []), deliveredToUserId]
              : msg.deliveredTo;

          return {
            ...msg,
            readBy: nextReadBy,
            deliveredTo: nextDeliveredTo,
          };
        }),
      };
    }),

  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  reset: () =>
    set({
      conversations: [],
      selectedConversation: null,
      messages: [],
      isLoading: false,
      error: null,
    }),
}));
