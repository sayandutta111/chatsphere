"use client";

import axios from "axios";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Download,
  FileText,
  Info,
  Loader2,
  Paperclip,
  RefreshCw,
  Send,
  Smile,
  Trash2,
  Users,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { useChatSocket } from "@/hooks/useChatSocket";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";
import {
  formatFileSize,
  getInitials,
  resolveMediaUrl,
} from "@/lib/media";
import {
  deleteMessage,
  getMessages,
  sendMessage,
  uploadAttachment,
} from "@/services/messageService";
import { getSocket } from "@/services/socket";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import {
  resolveUserOnline,
  usePresenceStore,
} from "@/store/presenceStore";
import { toast } from "@/store/toastStore";
import { useUiStore } from "@/store/uiStore";
import type { Conversation } from "@/types/conversation";
import type { ChatMessage } from "@/types/message";

interface Props {
  conversation: Conversation;
  onBack: () => void;
}

const QUICK_EMOJIS = [
  "👍",
  "❤️",
  "😂",
  "🔥",
  "🎉",
  "🙏",
  "👏",
  "😊",
  "🚀",
  "💯",
  "✨",
  "👀",
];

function getSenderId(sender: ChatMessage["sender"]): string {
  return typeof sender === "string" ? sender : sender._id;
}

function getSenderName(sender: ChatMessage["sender"]): string {
  return typeof sender === "string" ? "Member" : sender.name;
}

function sortChronologically(items: ChatMessage[]): ChatMessage[] {
  return [...items].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

function formatMessageDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

export default function ChatWindow({ conversation, onBack }: Props) {
  const currentUser = useAuthStore((state) => state.user);
  const messages = useChatStore((state) => state.messages);
  const setMessages = useChatStore((state) => state.setMessages);
  const prependMessages = useChatStore((state) => state.prependMessages);
  const addMessage = useChatStore((state) => state.addMessage);
  const removeMessage = useChatStore((state) => state.removeMessage);
  const onlineUserIds = usePresenceStore((state) => state.onlineUserIds);
  const hasPresenceSync = usePresenceStore((state) => state.hasSynced);
  const isGroupInfoOpen = useUiStore((state) => state.isGroupInfoOpen);
  const setGroupInfoOpen = useUiStore((state) => state.setGroupInfoOpen);
  const enterToSend = useUiStore((state) => state.enterToSend);
  const compactMessages = useUiStore((state) => state.compactMessages);

  useChatSocket(conversation._id);
  const typingUsers = useTypingIndicator(conversation._id);

  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploadingProgress, setUploadingProgress] = useState<number | null>(
    null,
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [error, setError] = useState("");

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const emojiButtonRef = useRef<HTMLButtonElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const skipNextAutoScrollRef = useRef(false);

  const isGroup = conversation.type === "group";
  const otherParticipant = conversation.participants.find(
    (participant) => participant._id !== currentUser?._id,
  );

  const title = isGroup
    ? conversation.groupName || "Group conversation"
    : otherParticipant?.name || "Conversation";

  const isOtherOnline =
    !isGroup &&
    resolveUserOnline(
      otherParticipant?._id,
      onlineUserIds,
      hasPresenceSync,
      otherParticipant?.isOnline,
    );

  const onlineGroupCount = isGroup
    ? conversation.participants.filter((p) =>
        resolveUserOnline(p._id, onlineUserIds, hasPresenceSync, p.isOnline),
      ).length
    : 0;

  const stopTypingNow = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    const socket = getSocket();
    if (socket?.connected) {
      socket.emit("stop_typing", { conversationId: conversation._id });
    }
  }, [conversation._id]);

  const loadInitialMessages = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getMessages(conversation._id, 1, 20);
      setMessages(sortChronologically(result.messages));
      setPage(1);
      setHasMore(Boolean(result.pagination?.hasMore));

      const socket = getSocket();
      if (socket?.connected) {
        socket.emit("mark_messages_read", {
          conversationId: conversation._id,
        });
      }
    } catch (err) {
      console.error(err);
      setError("Unable to load messages. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [conversation._id, setMessages]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const result = await getMessages(conversation._id, 1, 20);
        if (!active) return;

        setMessages(sortChronologically(result.messages));
        setPage(1);
        setHasMore(Boolean(result.pagination?.hasMore));

        const socket = getSocket();
        if (socket?.connected) {
          socket.emit("mark_messages_read", {
            conversationId: conversation._id,
          });
        }
      } catch (err) {
        if (!active) return;
        console.error(err);
        setError("Unable to load messages. Please try again.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      active = false;
      stopTypingNow();
    };
  }, [conversation._id, setMessages, stopTypingNow]);

  useEffect(() => {
    if (skipNextAutoScrollRef.current) {
      skipNextAutoScrollRef.current = false;
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (!showEmojiPicker) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        emojiPickerRef.current?.contains(target) ||
        emojiButtonRef.current?.contains(target)
      ) {
        return;
      }
      setShowEmojiPicker(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showEmojiPicker]);

  const handleLoadOlder = async () => {
    if (loadingMore || !hasMore) return;

    const container = scrollContainerRef.current;
    const prevScrollHeight = container?.scrollHeight || 0;

    try {
      setLoadingMore(true);
      const nextPage = page + 1;
      const result = await getMessages(conversation._id, nextPage, 20);
      skipNextAutoScrollRef.current = true;
      prependMessages(sortChronologically(result.messages));
      setPage(nextPage);
      setHasMore(Boolean(result.pagination?.hasMore));

      requestAnimationFrame(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevScrollHeight;
        }
      });
    } catch (err) {
      console.error(err);
      setError("Unable to load older messages.");
      toast.error("Load failed", "Unable to load older messages.");
    } finally {
      setLoadingMore(false);
    }
  };

  const handleContentChange = (value: string) => {
    setContent(value);

    const socket = getSocket();
    if (!socket?.connected) return;

    if (!value.trim()) {
      stopTypingNow();
      return;
    }

    const now = Date.now();
    if (now - lastTypingEmitRef.current > 800) {
      socket.emit("typing", { conversationId: conversation._id });
      lastTypingEmitRef.current = now;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stop_typing", { conversationId: conversation._id });
    }, 1200);
  };

  const submitMessage = async () => {
    const trimmed = content.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError("");
    stopTypingNow();

    try {
      const savedMessage = await sendMessage(conversation._id, trimmed);
      addMessage(savedMessage, currentUser?._id);
      setContent("");
      setShowEmojiPicker(false);
    } catch (err) {
      console.error(err);
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message ||
          "Message could not be sent. Please try again."
        : "Message could not be sent. Please try again.";
      setError(message);
      toast.error("Message not sent", message);
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitMessage();
  };

  const handleAttachmentChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      const msg = "File exceeds the 5MB upload limit.";
      setError(msg);
      toast.error("File too large", msg);
      event.target.value = "";
      return;
    }

    try {
      setError("");
      setUploadingProgress(0);
      const savedMessage = await uploadAttachment(
        conversation._id,
        file,
        (percent) => setUploadingProgress(percent),
      );
      addMessage(savedMessage, currentUser?._id);
      toast.success("Attachment sent", file.name);
    } catch (err) {
      console.error("Upload failed:", err);
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "File upload failed."
        : "File upload failed.";
      setError(message);
      toast.error("Upload failed", message);
    } finally {
      setUploadingProgress(null);
      event.target.value = "";
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      setDeletingId(messageId);
      setError("");
      await deleteMessage(messageId);
      const remaining = messages.filter((m) => m._id !== messageId);
      const latest = remaining[remaining.length - 1];
      removeMessage(
        conversation._id,
        messageId,
        latest
          ? {
              _id: latest._id,
              content: latest.content,
              sender: latest.sender,
              messageType: latest.messageType,
              attachment: latest.attachment,
              createdAt: latest.createdAt,
            }
          : null,
      );
      toast.success("Message deleted");
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Unable to delete message."
        : "Unable to delete message.";
      setError(message);
      toast.error("Delete failed", message);
    } finally {
      setDeletingId(null);
    }
  };

  const typingLabel =
    typingUsers.length === 1
      ? `${typingUsers[0].userName || "Someone"} is typing...`
      : typingUsers.length > 1
        ? `${typingUsers.length} people are typing...`
        : "";

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-[#0E1220] bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.07),transparent_55%)]">
      <header className="flex h-[76px] shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0E1220]/85 px-4 backdrop-blur-md sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/5 md:hidden"
            aria-label="Back to conversations"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 shadow-md shadow-violet-950/30">
            {isGroup ? (
              <div className="flex h-full w-full items-center justify-center text-white">
                <Users size={20} />
              </div>
            ) : otherParticipant?.avatar ? (
              <img
                src={resolveMediaUrl(otherParticipant.avatar)}
                alt={title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm font-bold text-white">
                {getInitials(title)}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h2 className="truncate font-semibold text-white">{title}</h2>
            <p className="flex items-center gap-1.5 text-xs text-slate-400">
              {!isGroup && (
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${
                    isOtherOnline ? "bg-emerald-400" : "bg-slate-500"
                  }`}
                />
              )}
              {isGroup
                ? `${conversation.participants.length} members · ${onlineGroupCount} online`
                : isOtherOnline
                  ? "Online"
                  : "Offline"}
            </p>
          </div>
        </div>

        {isGroup && (
          <button
            type="button"
            onClick={() => setGroupInfoOpen(!isGroupInfoOpen)}
            aria-label="Toggle group info"
            title="Group info"
            className={`rounded-xl p-2.5 transition ${
              isGroupInfoOpen
                ? "bg-violet-600/20 text-violet-300"
                : "text-slate-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Info size={19} />
          </button>
        )}
      </header>

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 py-6 sm:px-8"
      >
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 size={24} className="animate-spin text-violet-400" />
          </div>
        ) : error && messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm text-red-300">{error}</p>
            <button
              type="button"
              onClick={loadInitialMessages}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center">
            <div>
              <p className="font-medium text-white">Start a conversation</p>
              <p className="mt-2 text-sm text-slate-400">
                Send your first message to {title}.
              </p>
            </div>
          </div>
        ) : (
          <div
            className={`mx-auto flex max-w-3xl flex-col ${
              compactMessages ? "gap-2" : "gap-4"
            }`}
          >
            {hasMore && (
              <div className="flex justify-center pb-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={handleLoadOlder}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#141829] px-4 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/5 disabled:opacity-50"
                >
                  {loadingMore && (
                    <Loader2 size={13} className="animate-spin" />
                  )}
                  {loadingMore ? "Loading..." : "Load older messages"}
                </button>
              </div>
            )}

            {messages.map((message, index) => {
              const senderId = getSenderId(message.sender);
              const isMine = senderId === currentUser?._id;
              const previousMessage = index > 0 ? messages[index - 1] : null;
              const currentDay = new Date(message.createdAt).toDateString();
              const previousDay = previousMessage
                ? new Date(previousMessage.createdAt).toDateString()
                : null;
              const showDayDivider = currentDay !== previousDay;

              const isReadByRecipient = (message.readBy || []).some(
                (id) => id !== currentUser?._id,
              );
              const isDeliveredToRecipient = (message.deliveredTo || []).some(
                (id) => id !== currentUser?._id,
              );

              const attachmentUrl = resolveMediaUrl(message.attachment?.url);
              const attachmentName =
                message.attachment?.fileName ||
                message.attachment?.name ||
                "Attachment";

              return (
                <div key={message._id} className="space-y-3">
                  {showDayDivider && (
                    <div className="flex items-center justify-center py-1">
                      <span className="rounded-full border border-white/[0.08] bg-[#141829]/90 px-3 py-1 text-[11px] font-medium text-slate-400">
                        {formatMessageDay(message.createdAt)}
                      </span>
                    </div>
                  )}

                  <div
                    className={`group flex items-end gap-2 ${
                      isMine ? "justify-end" : "justify-start"
                    }`}
                  >
                  {isMine && (
                    <button
                      type="button"
                      disabled={deletingId === message._id}
                      onClick={() => handleDeleteMessage(message._id)}
                      title="Delete message"
                      aria-label="Delete message"
                      className="rounded-lg p-1.5 text-slate-500 opacity-0 transition hover:bg-red-500/10 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
                    >
                      {deletingId === message._id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 ${
                      compactMessages ? "py-2" : "py-3"
                    } sm:max-w-[70%] ${
                      isMine
                        ? "rounded-br-md bg-violet-600 text-white shadow-md shadow-violet-950/30"
                        : "rounded-bl-md border border-white/10 bg-[#141829] text-slate-100"
                    }`}
                  >
                    {isGroup && !isMine && (
                      <p className="mb-1 text-[11px] font-semibold text-violet-300">
                        {getSenderName(message.sender)}
                      </p>
                    )}

                    {message.messageType === "image" && attachmentUrl && (
                      <a
                        href={attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mb-2 block overflow-hidden rounded-xl border border-white/10"
                      >
                        <img
                          src={attachmentUrl}
                          alt={attachmentName}
                          className="max-h-64 w-full object-cover"
                        />
                      </a>
                    )}

                    {message.messageType === "file" && attachmentUrl && (
                      <a
                        href={attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={attachmentName}
                        className={`mb-2 flex items-center gap-3 rounded-xl border p-3 transition ${
                          isMine
                            ? "border-white/20 bg-white/10 hover:bg-white/15"
                            : "border-white/10 bg-[#0E1220] hover:bg-white/5"
                        }`}
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/20 text-violet-200">
                          <FileText size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">
                            {attachmentName}
                          </p>
                          {message.attachment?.size && (
                            <p className="text-[11px] opacity-70">
                              {formatFileSize(message.attachment.size)}
                            </p>
                          )}
                        </div>
                        <Download size={16} className="shrink-0 opacity-80" />
                      </a>
                    )}

                    {message.content && (
                      <p className="whitespace-pre-wrap break-words text-sm leading-6">
                        {message.content}
                      </p>
                    )}

                    <div className="mt-1.5 flex items-center justify-end gap-1.5">
                      <span className="text-[10px] opacity-65">
                        {new Date(message.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>

                      {isMine &&
                        (isReadByRecipient ? (
                          <CheckCheck
                            size={14}
                            aria-label="Read"
                            className="text-sky-200"
                          />
                        ) : isDeliveredToRecipient ? (
                          <CheckCheck
                            size={14}
                            aria-label="Delivered"
                            className="opacity-70"
                          />
                        ) : (
                          <Check
                            size={14}
                            aria-label="Sent"
                            className="opacity-65"
                          />
                        ))}
                    </div>
                  </div>
                </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {typingLabel && (
        <div className="px-6 pb-2 text-xs text-violet-300">{typingLabel}</div>
      )}

      {uploadingProgress !== null && (
        <div className="mx-auto mb-2 w-full max-w-3xl px-4 sm:px-6">
          <div className="rounded-xl border border-violet-500/20 bg-[#141829] px-3.5 py-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Uploading attachment...</span>
              <span>{uploadingProgress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-violet-500 transition-all"
                style={{ width: `${uploadingProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {error && messages.length > 0 && (
        <p role="alert" className="px-6 pb-2 text-xs text-red-400">
          {error}
        </p>
      )}

      <form
        onSubmit={handleSend}
        className="relative border-t border-white/10 p-4 sm:px-6"
      >
        {showEmojiPicker && (
          <div
            ref={emojiPickerRef}
            className="absolute bottom-20 right-6 z-20 flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#141829] p-3 shadow-2xl"
          >
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleContentChange(`${content}${emoji}`)}
                className="rounded-lg p-1.5 text-lg transition hover:bg-white/10"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={handleAttachmentChange}
        />

        <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-white/10 bg-[#141829] p-2 focus-within:border-violet-500/50">
          <button
            type="button"
            disabled={uploadingProgress !== null}
            onClick={() => fileInputRef.current?.click()}
            title="Attach image or PDF"
            aria-label="Attach file"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
          >
            <Paperclip size={19} />
          </button>

          <input
            value={content}
            onChange={(event) => handleContentChange(event.target.value)}
            onKeyDown={(event) => {
              if (!enterToSend && event.key === "Enter" && !event.ctrlKey) {
                event.preventDefault();
              }
            }}
            placeholder="Write your message..."
            className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-slate-500"
          />

          <button
            ref={emojiButtonRef}
            type="button"
            onClick={() => setShowEmojiPicker((prev) => !prev)}
            title="Insert emoji"
            aria-label="Insert emoji"
            className="hidden rounded-xl p-2 text-slate-400 transition hover:bg-white/5 hover:text-white sm:block"
          >
            <Smile size={19} />
          </button>

          <button
            type="submit"
            disabled={!content.trim() || sending}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {sending ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
