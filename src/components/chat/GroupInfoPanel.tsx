"use client";

import axios from "axios";
import {
  Check,
  Crown,
  Loader2,
  LogOut,
  Pencil,
  Search,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { getInitials, resolveMediaUrl } from "@/lib/media";
import {
  addGroupMembers,
  removeGroupMember,
  searchUsers,
  updateGroupInfo,
} from "@/services/chatService";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import {
  resolveUserOnline,
  usePresenceStore,
} from "@/store/presenceStore";
import { toast } from "@/store/toastStore";
import { useUiStore } from "@/store/uiStore";
import type { Conversation } from "@/types/conversation";
import type { User } from "@/types/user";

interface GroupInfoPanelProps {
  conversation: Conversation;
}

export default function GroupInfoPanel({ conversation }: GroupInfoPanelProps) {
  const currentUser = useAuthStore((state) => state.user);
  const onlineUserIds = usePresenceStore((state) => state.onlineUserIds);
  const hasPresenceSync = usePresenceStore((state) => state.hasSynced);
  const updateConversation = useChatStore((state) => state.updateConversation);
  const removeConversation = useChatStore((state) => state.removeConversation);
  const setGroupInfoOpen = useUiStore((state) => state.setGroupInfoOpen);

  const adminId =
    typeof conversation.groupAdmin === "string"
      ? conversation.groupAdmin
      : conversation.groupAdmin?._id;
  const isAdmin = Boolean(currentUser && adminId === currentUser._id);

  const [editingName, setEditingName] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState(
    conversation.groupName || "",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const users = await searchUsers(trimmed);
        if (!cancelled) {
          const existing = new Set(
            conversation.participants.map((p) => p._id),
          );
          setSearchResults(users.filter((u) => !existing.has(u._id)));
        }
      } catch (err) {
        if (!cancelled) console.error(err);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, isAdmin, conversation.participants]);

  const handleRename = async () => {
    const trimmed = groupNameInput.trim();
    if (trimmed.length < 2) {
      setError("Group name must be at least 2 characters.");
      return;
    }

    try {
      setBusyId("rename");
      setError("");
      const updated = await updateGroupInfo(conversation._id, trimmed);
      updateConversation(updated);
      setEditingName(false);
      toast.success("Group renamed");
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Unable to rename group."
        : "Unable to rename group.";
      setError(message);
      toast.error("Rename failed", message);
    } finally {
      setBusyId(null);
    }
  };

  const handleAddMember = async (userId: string) => {
    try {
      setBusyId(userId);
      setError("");
      const updated = await addGroupMembers(conversation._id, [userId]);
      updateConversation(updated);
      setSearchResults((prev) => prev.filter((u) => u._id !== userId));
      toast.success("Member added");
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Unable to add member."
        : "Unable to add member.";
      setError(message);
      toast.error("Add member failed", message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveOrLeave = async (memberId: string) => {
    try {
      setBusyId(memberId);
      setError("");
      const updated = await removeGroupMember(conversation._id, memberId);
      if (memberId === currentUser?._id) {
        removeConversation(conversation._id);
        setGroupInfoOpen(false);
        toast.info("Left group", `You left ${conversation.groupName || "the group"}.`);
      } else if (updated) {
        updateConversation(updated);
        toast.success("Member removed");
      }
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Action failed."
        : "Action failed.";
      setError(message);
      toast.error("Action failed", message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-xs flex-col border-l border-white/10 bg-[#141829] lg:static lg:z-auto">
      <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-5">
        <h3 className="text-sm font-semibold text-white">Group Info</h3>
        <button
          type="button"
          onClick={() => setGroupInfoOpen(false)}
          aria-label="Close group info"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-lg font-bold text-white shadow-lg shadow-violet-900/30">
            {getInitials(conversation.groupName || "Group")}
          </div>

          {editingName ? (
            <div className="mt-4 flex w-full items-center gap-2">
              <input
                value={groupNameInput}
                onChange={(e) => setGroupNameInput(e.target.value)}
                maxLength={80}
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0E1220] px-3 py-1.5 text-sm text-white outline-none focus:border-violet-500"
              />
              <button
                type="button"
                disabled={busyId === "rename"}
                onClick={handleRename}
                className="rounded-lg bg-violet-600 p-1.5 text-white hover:bg-violet-500"
                aria-label="Save group name"
              >
                {busyId === "rename" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Check size={15} />
                )}
              </button>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2">
              <h4 className="text-base font-semibold text-white">
                {conversation.groupName || "Group Chat"}
              </h4>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setGroupNameInput(conversation.groupName || "");
                    setEditingName(true);
                  }}
                  aria-label="Rename group"
                  className="rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white"
                >
                  <Pencil size={14} />
                </button>
              )}
            </div>
          )}

          <p className="mt-1 text-xs text-slate-400">
            {conversation.participants.length} members
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300"
          >
            {error}
          </p>
        )}

        {isAdmin && (
          <div className="mt-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Add members
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0E1220] px-3 py-2">
              <Search size={14} className="text-slate-500" />
              <input
                value={searchQuery}
                onChange={(e) => {
                  const value = e.target.value;
                  setSearchQuery(value);
                  if (value.trim().length < 2) {
                    setSearchResults([]);
                  }
                }}
                placeholder="Search users to add..."
                className="w-full bg-transparent text-xs text-white outline-none placeholder:text-slate-500"
              />
              {searching && (
                <Loader2 size={14} className="animate-spin text-violet-400" />
              )}
            </div>

            {searchResults.length > 0 && (
              <div className="mt-2 space-y-1 rounded-xl border border-white/10 bg-[#0E1220] p-1.5">
                {searchResults.map((user) => (
                  <div
                    key={user._id}
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-white">
                        {user.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {user.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === user._id}
                      onClick={() => handleAddMember(user._id)}
                      className="flex items-center gap-1 rounded-lg bg-violet-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-violet-500 disabled:opacity-50"
                    >
                      {busyId === user._id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <UserPlus size={12} />
                      )}
                      Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Participants
          </p>

          <div className="space-y-2">
            {conversation.participants.map((member) => {
              const memberIsAdmin = member._id === adminId;
              const isOnline = resolveUserOnline(
                member._id,
                onlineUserIds,
                hasPresenceSync,
                member.isOnline,
              );

              return (
                <div
                  key={member._id}
                  className="flex items-center gap-3 rounded-xl border border-white/5 bg-[#0E1220]/70 p-2.5"
                >
                  <div className="relative h-9 w-9 shrink-0">
                    <div className="h-full w-full overflow-hidden rounded-full bg-gradient-to-br from-violet-500 to-indigo-600">
                      {member.avatar ? (
                        <img
                          src={resolveMediaUrl(member.avatar)}
                          alt={member.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-bold text-white">
                          {getInitials(member.name)}
                        </div>
                      )}
                    </div>
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0E1220] bg-emerald-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-medium text-white">
                        {member.name}
                        {member._id === currentUser?._id ? " (You)" : ""}
                      </p>
                      {memberIsAdmin && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-medium text-violet-300">
                          <Crown size={10} />
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-slate-400">
                      {isOnline ? "Online" : "Offline"}
                    </p>
                  </div>

                  {isAdmin && !memberIsAdmin && (
                    <button
                      type="button"
                      disabled={busyId === member._id}
                      onClick={() => handleRemoveOrLeave(member._id)}
                      title="Remove member"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                    >
                      {busyId === member._id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <UserMinus size={14} />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {!isAdmin && currentUser && (
        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            disabled={busyId === currentUser._id}
            onClick={() => handleRemoveOrLeave(currentUser._id)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 py-2.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/20"
          >
            {busyId === currentUser._id ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <LogOut size={14} />
            )}
            Leave group
          </button>
        </div>
      )}
    </aside>
  );
}
