"use client";

import axios from "axios";
import { Check, Loader2, Search, Users, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { getInitials, resolveMediaUrl } from "@/lib/media";
import {
  createGroupConversation,
  createOrGetConversation,
  listUsers,
} from "@/services/chatService";
import { useChatStore } from "@/store/chatStore";
import {
  resolveUserOnline,
  usePresenceStore,
} from "@/store/presenceStore";
import { toast } from "@/store/toastStore";
import { useUiStore } from "@/store/uiStore";
import type { User } from "@/types/user";

const USERS_PAGE_SIZE = 20;

export default function NewConversationModal() {
  const isOpen = useUiStore((state) => state.isNewChatModalOpen);
  if (!isOpen) return null;
  return <NewConversationModalContent />;
}

function NewConversationModalContent() {
  const mode = useUiStore((state) => state.newChatMode);
  const openNewChatModal = useUiStore((state) => state.openNewChatModal);
  const closeNewChatModal = useUiStore((state) => state.closeNewChatModal);
  const upsertConversation = useChatStore((state) => state.upsertConversation);
  const selectConversation = useChatStore((state) => state.selectConversation);
  const onlineUserIds = usePresenceStore((state) => state.onlineUserIds);
  const hasPresenceSync = usePresenceStore((state) => state.hasSynced);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<User[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchUsersPage = useCallback(
    async (searchText: string, pageNum: number, append: boolean) => {
      try {
        if (append) {
          setLoadingMore(true);
        } else {
          setLoadingUsers(true);
        }
        setError("");

        const res = await listUsers(
          searchText.trim(),
          pageNum,
          USERS_PAGE_SIZE,
        );

        setResults((prev) => {
          if (!append) return res.users;
          const seen = new Set(prev.map((u) => u._id));
          return [...prev, ...res.users.filter((u) => !seen.has(u._id))];
        });
        setPage(res.pagination.page);
        setHasMore(res.pagination.hasMore);
        setTotalUsers(res.pagination.totalUsers);
      } catch (err) {
        console.error(err);
        setError("Unable to load registered users.");
      } finally {
        setLoadingUsers(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  useEffect(() => {
    const timer = setTimeout(
      () => {
        fetchUsersPage(query, 1, false);
      },
      query.trim() ? 250 : 0,
    );

    return () => clearTimeout(timer);
  }, [query, fetchUsersPage]);

  const handleLoadMore = () => {
    if (loadingMore || !hasMore) return;
    fetchUsersPage(query, page + 1, true);
  };

  const handleListScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    if (
      hasMore &&
      !loadingMore &&
      el.scrollHeight - el.scrollTop - el.clientHeight < 60
    ) {
      handleLoadMore();
    }
  };

  const handleStartDirect = async (user: User) => {
    try {
      setSubmitting(true);
      setError("");
      const conversation = await createOrGetConversation(user._id);
      upsertConversation(conversation);
      selectConversation(conversation);
      closeNewChatModal();
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to start conversation."
        : "Failed to start conversation.";
      setError(message);
      toast.error("Unable to start chat", message);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleGroupUser = (user: User) => {
    setSelectedUsers((prev) =>
      prev.some((item) => item._id === user._id)
        ? prev.filter((item) => item._id !== user._id)
        : [...prev, user],
    );
  };

  const handleCreateGroup = async () => {
    const trimmedName = groupName.trim();
    if (trimmedName.length < 2) {
      setError("Group name must be at least 2 characters.");
      return;
    }
    if (selectedUsers.length === 0) {
      setError("Select at least one user to create a group.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      const conversation = await createGroupConversation(
        trimmedName,
        selectedUsers.map((u) => u._id),
      );
      upsertConversation(conversation);
      selectConversation(conversation);
      toast.success("Group created", `${trimmedName} is ready.`);
      closeNewChatModal();
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to create group conversation."
        : "Failed to create group conversation.";
      setError(message);
      toast.error("Could not create group", message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Start conversation"
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-white/10 bg-[#141829] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {mode === "group" ? "Create Group Chat" : "New Conversation"}
          </h2>
          <button
            type="button"
            onClick={closeNewChatModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#0E1220] p-1">
          <button
            type="button"
            onClick={() => openNewChatModal("direct")}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "direct"
                ? "bg-violet-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Direct Message
          </button>
          <button
            type="button"
            onClick={() => openNewChatModal("group")}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "group"
                ? "bg-violet-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Group Chat
          </button>
        </div>

        {mode === "group" && (
          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Group name
              </label>
              <input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Product Engineering"
                maxLength={80}
                className="w-full rounded-xl border border-white/10 bg-[#0E1220] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500"
              />
            </div>

            {selectedUsers.length > 0 && (
              <div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
                {selectedUsers.map((member) => (
                  <button
                    key={member._id}
                    type="button"
                    onClick={() => toggleGroupUser(member)}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/15 px-2.5 py-1 text-xs text-violet-200 hover:bg-violet-500/25"
                  >
                    <span className="truncate">{member.name}</span>
                    <X size={12} className="shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0E1220] px-3.5 py-2.5 focus-within:border-violet-500/60">
            <Search size={16} className="shrink-0 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
              autoFocus
            />
            {loadingUsers && (
              <Loader2 size={16} className="animate-spin text-violet-400" />
            )}
          </div>

          {!loadingUsers && totalUsers > 0 && (
            <p className="mt-2 text-[11px] text-slate-400">
              Showing {results.length} of {totalUsers} registered users
            </p>
          )}
        </div>

        <div
          onScroll={handleListScroll}
          className="mt-2 min-h-[160px] flex-1 overflow-y-auto pr-1"
        >
          {loadingUsers ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 size={20} className="animate-spin text-violet-400" />
            </div>
          ) : results.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              {query.trim()
                ? `No users found matching "${query.trim()}".`
                : "No other registered users yet."}
            </p>
          ) : (
            <div className="space-y-1">
              {results.map((user) => {
                const isSelected = selectedUsers.some(
                  (u) => u._id === user._id,
                );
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
                    disabled={submitting}
                    onClick={() =>
                      mode === "direct"
                        ? handleStartDirect(user)
                        : toggleGroupUser(user)
                    }
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      isSelected
                        ? "border border-violet-500/30 bg-violet-500/10"
                        : "border border-transparent hover:bg-white/[0.04]"
                    }`}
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
                        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#141829] bg-emerald-400" />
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

                    {mode === "group" && isSelected && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white">
                        <Check size={14} />
                      </span>
                    )}
                  </button>
                );
              })}

              {hasMore && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={handleLoadMore}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E1220] px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5 disabled:opacity-50"
                  >
                    {loadingMore && (
                      <Loader2 size={13} className="animate-spin" />
                    )}
                    {loadingMore ? "Loading..." : "Load more users"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs text-red-400">
            {error}
          </p>
        )}

        {mode === "group" && (
          <button
            type="button"
            disabled={submitting}
            onClick={handleCreateGroup}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Users size={16} />
            )}
            Create Group ({selectedUsers.length} selected)
          </button>
        )}
      </div>
    </div>
  );
}
