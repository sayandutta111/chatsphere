"use client";

import { Loader2, Plus, RefreshCw, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";

import {
  formatConversationTime,
  getInitials,
  resolveMediaUrl,
} from "@/lib/media";
import { createOrGetConversation, searchUsers } from "@/services/chatService";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { resolveUserOnline, usePresenceStore } from "@/store/presenceStore";
import { toast } from "@/store/toastStore";
import { useUiStore } from "@/store/uiStore";
import type { Conversation } from "@/types/conversation";
import type { User } from "@/types/user";

interface ConversationListProps {
  onRetry: () => void;
}

function getConversationPreview(conversation: Conversation): string {
  if (!conversation.lastMessage) {
    return conversation.type === "group"
      ? `${conversation.participants.length} members`
      : "No messages yet";
  }

  if (conversation.lastMessage.messageType === "image") {
    return conversation.lastMessage.content || "📷 Photo";
  }
  if (conversation.lastMessage.messageType === "file") {
    return (
      conversation.lastMessage.attachment?.fileName ||
      conversation.lastMessage.content ||
      "📎 Attachment"
    );
  }
  return conversation.lastMessage.content;
}

export default function ConversationList({ onRetry }: ConversationListProps) {
  const currentUser = useAuthStore((state) => state.user);
  const conversations = useChatStore((state) => state.conversations);
  const selectedConversation = useChatStore(
    (state) => state.selectedConversation,
  );
  const selectConversation = useChatStore((state) => state.selectConversation);
  const upsertConversation = useChatStore((state) => state.upsertConversation);
  const isLoading = useChatStore((state) => state.isLoading);
  const error = useChatStore((state) => state.error);
  const onlineUserIds = usePresenceStore((state) => state.onlineUserIds);
  const hasPresenceSync = usePresenceStore((state) => state.hasSynced);
  const activeNavTab = useUiStore((state) => state.activeNavTab);
  const openNewChatModal = useUiStore((state) => state.openNewChatModal);
  const setGroupInfoOpen = useUiStore((state) => state.setGroupInfoOpen);

  const [searchQuery, setSearchQuery] = useState("");
  const [userResults, setUserResults] = useState<User[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [startingUserId, setStartingUserId] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setSearchingUsers(true);
        const users = await searchUsers(trimmed);
        if (!cancelled) {
          setUserResults(users);
        }
      } catch (err) {
        if (!cancelled) console.error(err);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSelectConversation = (conversation: Conversation) => {
    setGroupInfoOpen(false);
    selectConversation(conversation);
  };

  const handleStartDirectChat = async (user: User) => {
    try {
      setStartingUserId(user._id);
      const conversation = await createOrGetConversation(user._id);
      upsertConversation(conversation);
      selectConversation(conversation);
      setSearchQuery("");
      setUserResults([]);
    } catch (err) {
      console.error("Failed to open conversation:", err);
      toast.error("Unable to start conversation", "Please try again.");
    } finally {
      setStartingUserId(null);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleConversations = conversations.filter((conversation) => {
    if (activeNavTab === "groups" && conversation.type !== "group") {
      return false;
    }

    if (!normalizedQuery) return true;

    const otherParticipant = conversation.participants.find(
      (p) => p._id !== currentUser?._id,
    );
    const title =
      conversation.type === "group"
        ? conversation.groupName || "Group chat"
        : otherParticipant?.name || "";

    const preview = conversation.lastMessage?.content || "";
    return (
      title.toLowerCase().includes(normalizedQuery) ||
      preview.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <section className="flex h-full w-full flex-col border-r border-white/[0.08] bg-[#141829] md:w-[330px] lg:w-[360px]">
      <div className="flex items-center justify-between px-5 pb-3 pt-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            {activeNavTab === "groups" ? "Groups" : "Messages"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {conversations.length > 0
              ? `${conversations.length} conversation${conversations.length === 1 ? "" : "s"}`
              : "Real-time conversations"}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            openNewChatModal(activeNavTab === "groups" ? "group" : "direct")
          }
          title={
            activeNavTab === "groups" ? "Create group" : "New conversation"
          }
          aria-label="New conversation"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-600/25 transition hover:from-violet-500 hover:to-indigo-500"
        >
          <Plus size={19} />
        </button>
      </div>

      <div className="space-y-3 px-5 pb-4">
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#0E1220] px-3.5 py-2.5 transition focus-within:border-violet-500/60 focus-within:ring-2 focus-within:ring-violet-500/15">
          <Search size={16} className="shrink-0 text-slate-500" />
          <input
            value={searchQuery}
            onChange={(e) => {
              const value = e.target.value;
              setSearchQuery(value);
              if (value.trim().length < 2) {
                setUserResults([]);
                setSearchingUsers(false);
              }
            }}
            placeholder="Search chats or find people..."
            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
          {searchingUsers && (
            <Loader2 size={15} className="animate-spin text-violet-400" />
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.07] bg-[#0E1220] p-1">
          <button
            type="button"
            onClick={() => useUiStore.getState().setActiveNavTab("all")}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              activeNavTab === "all"
                ? "bg-violet-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            All Chats
          </button>
          <button
            type="button"
            onClick={() => useUiStore.getState().setActiveNavTab("groups")}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              activeNavTab === "groups"
                ? "bg-violet-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Groups
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {isLoading ? (
          <div className="space-y-2 px-2 pt-2">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="flex animate-pulse items-center gap-3 rounded-xl p-3"
              >
                <div className="h-12 w-12 shrink-0 rounded-full bg-white/5" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 rounded bg-white/5" />
                  <div className="h-3 w-4/5 rounded bg-white/5" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="mx-2 mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-center">
            <p className="text-xs text-red-300">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15"
            >
              <RefreshCw size={13} />
              Retry
            </button>
          </div>
        ) : (
          <>
            {visibleConversations.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-medium text-slate-300">
                  {normalizedQuery
                    ? "No matching conversations"
                    : activeNavTab === "groups"
                      ? "No group chats yet"
                      : "No conversations yet"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {normalizedQuery
                    ? "Try another name or start a chat from people below."
                    : "Start a new chat or create a group to begin messaging."}
                </p>
                {!normalizedQuery && (
                  <button
                    type="button"
                    onClick={() =>
                      openNewChatModal(
                        activeNavTab === "groups" ? "group" : "direct",
                      )
                    }
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-500"
                  >
                    <Plus size={14} />
                    {activeNavTab === "groups" ? "Create Group" : "New Chat"}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {visibleConversations.map((conversation) => {
                  const selected =
                    selectedConversation?._id === conversation._id;
                  const otherParticipant = conversation.participants.find(
                    (p) => p._id !== currentUser?._id,
                  );

                  const isGroup = conversation.type === "group";
                  const title = isGroup
                    ? conversation.groupName || "Group Chat"
                    : otherParticipant?.name || "Conversation";

                  const isOnline =
                    !isGroup &&
                    resolveUserOnline(
                      otherParticipant?._id,
                      onlineUserIds,
                      hasPresenceSync,
                      otherParticipant?.isOnline,
                    );

                  const unreadCount = conversation.unreadCount || 0;
                  const timestamp = formatConversationTime(
                    conversation.lastMessageAt ||
                      conversation.lastMessage?.createdAt ||
                      conversation.updatedAt,
                  );

                  const lastSenderId =
                    typeof conversation.lastMessage?.sender === "string"
                      ? conversation.lastMessage.sender
                      : conversation.lastMessage?.sender?._id;
                  const lastIsMine =
                    Boolean(currentUser?._id) &&
                    lastSenderId === currentUser?._id;

                  return (
                    <button
                      key={conversation._id}
                      type="button"
                      onClick={() => handleSelectConversation(conversation)}
                      className={`group relative flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                        selected
                          ? "border border-violet-500/35 bg-violet-500/12 shadow-sm"
                          : "border border-transparent hover:bg-white/[0.04]"
                      }`}
                    >
                      {selected && (
                        <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-violet-500" />
                      )}
                      <div className="relative shrink-0">
                        {isGroup ? (
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
                            <Users size={20} />
                          </div>
                        ) : otherParticipant?.avatar ? (
                          <img
                            src={resolveMediaUrl(otherParticipant.avatar)}
                            alt={title}
                            className="h-12 w-12 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-bold text-white">
                            {getInitials(title)}
                          </div>
                        )}

                        {isOnline && (
                          <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-[#141829] bg-emerald-400" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-white">
                            {title}
                          </p>
                          {timestamp && (
                            <span className="shrink-0 text-[11px] text-slate-400">
                              {timestamp}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              unreadCount > 0
                                ? "font-medium text-slate-200"
                                : "text-slate-400"
                            }`}
                          >
                            {lastIsMine && conversation.lastMessage
                              ? "You: "
                              : ""}
                            {getConversationPreview(conversation)}
                          </p>

                          {unreadCount > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-violet-600 px-1.5 text-[10px] font-bold text-white">
                              {unreadCount > 99 ? "99+" : unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {normalizedQuery.length >= 2 && userResults.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-3">
                <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  People on ChatSphere
                </p>
                <div className="space-y-1">
                  {userResults.map((user) => {
                    const isOnline = resolveUserOnline(
                      user._id,
                      onlineUserIds,
                      hasPresenceSync,
                      user.isOnline,
                    );

                    return (
                      <button
                        key={user._id}
                        type="button"
                        disabled={startingUserId === user._id}
                        onClick={() => handleStartDirectChat(user)}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.04]"
                      >
                        <div className="relative h-10 w-10 shrink-0">
                          <div className="h-full w-full overflow-hidden rounded-full bg-gradient-to-br from-violet-500 to-indigo-600">
                            {user.avatar ? (
                              <img
                                src={resolveMediaUrl(user.avatar)}
                                alt={user.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs font-bold text-white">
                                {getInitials(user.name)}
                              </div>
                            )}
                          </div>
                          {isOnline && (
                            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#141829] bg-emerald-400" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">
                            {user.name}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {user.email}
                          </p>
                        </div>

                        {startingUserId === user._id && (
                          <Loader2
                            size={15}
                            className="animate-spin text-violet-400"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
