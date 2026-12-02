"use client";

import axios from "axios";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";

import ChatSidebar from "@/components/chat/ChatSidebar";
import { useAuth } from "@/hooks/useAuth";
import { getInitials, resolveMediaUrl } from "@/lib/media";
import { logoutUser } from "@/services/authService";
import { disconnectSocket } from "@/services/socket";
import { updateUserProfile, uploadUserAvatar } from "@/services/userService";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { usePresenceStore } from "@/store/presenceStore";
import { toast } from "@/store/toastStore";
import { useUiStore } from "@/store/uiStore";
import type { User } from "@/types/user";

export default function ProfileSettings() {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth({
    requireAuth: true,
  });

  if (authLoading || !isAuthenticated || !user) {
    return (
      <main className="flex h-dvh items-center justify-center bg-[#0E1220] text-white">
        <Loader2 size={28} className="animate-spin text-violet-400" />
      </main>
    );
  }

  return <ProfileSettingsContent key={user._id} user={user} />;
}

function ProfileSettingsContent({ user }: { user: User }) {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);
  const clearUser = useAuthStore((state) => state.logout);
  const enterToSend = useUiStore((state) => state.enterToSend);
  const compactMessages = useUiStore((state) => state.compactMessages);
  const soundEnabled = useUiStore((state) => state.soundEnabled);
  const setEnterToSend = useUiStore((state) => state.setEnterToSend);
  const setCompactMessages = useUiStore((state) => state.setCompactMessages);
  const setSoundEnabled = useUiStore((state) => state.setSoundEnabled);

  const [name, setName] = useState(user.name || "");
  const [bio, setBio] = useState(user.bio || "");
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 50) {
      const msg = "Display name must be between 2 and 50 characters.";
      setError(msg);
      toast.error("Invalid name", msg);
      return;
    }

    try {
      setSaving(true);
      setError("");
      setStatusMessage("");
      const updated = await updateUserProfile({
        name: trimmedName,
        bio: bio.trim(),
      });
      setUser(updated);
      setStatusMessage("Profile updated successfully.");
      toast.success("Profile updated");
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Unable to update profile."
        : "Unable to update profile.";
      setError(message);
      toast.error("Update failed", message);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      const msg = "Avatar image must be 2MB or smaller.";
      setError(msg);
      toast.error("Image too large", msg);
      event.target.value = "";
      return;
    }

    try {
      setUploadingAvatar(true);
      setError("");
      setStatusMessage("");
      const updated = await uploadUserAvatar(file);
      setUser(updated);
      setStatusMessage("Avatar updated.");
      toast.success("Avatar updated");
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Unable to upload avatar."
        : "Unable to upload avatar.";
      setError(message);
      toast.error("Avatar upload failed", message);
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      toast.info("Signed out", "Your session has ended.");
    } catch (err) {
      console.error(err);
      toast.error("Logout warning", "Cleared local session.");
    } finally {
      disconnectSocket();
      clearUser();
      useChatStore.getState().reset();
      usePresenceStore.getState().reset();
      useUiStore.getState().reset();
      router.replace("/login");
    }
  };

  return (
    <main className="flex min-h-dvh bg-[#0E1220] text-white">
      <div className="hidden md:flex">
        <ChatSidebar />
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link
                href="/chat"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#141829] text-slate-300 transition hover:bg-white/5 hover:text-white"
                aria-label="Back to chats"
              >
                <ArrowLeft size={18} />
              </Link>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  Profile & Settings
                </h1>
                <p className="text-xs text-slate-400">
                  Manage your account identity and messaging preferences
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20"
            >
              <LogOut size={15} />
              Log out
            </button>
          </div>

          <section className="rounded-2xl border border-white/10 bg-[#141829] p-6">
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <div className="relative">
                <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-violet-500 bg-gradient-to-br from-violet-500 to-indigo-600">
                  {user.avatar ? (
                    <img
                      src={resolveMediaUrl(user.avatar)}
                      alt={user.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xl font-bold text-white">
                      {getInitials(user.name)}
                    </div>
                  )}
                </div>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />

                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  aria-label="Upload avatar"
                  className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-violet-600 text-white shadow-lg transition hover:bg-violet-500 disabled:opacity-50"
                >
                  {uploadingAvatar ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Camera size={14} />
                  )}
                </button>
              </div>

              <div>
                <h2 className="text-lg font-semibold text-white">
                  {user.name}
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400">
                  <Mail size={14} />
                  {user.email}
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-300">
                  <ShieldCheck size={13} />
                  Active session
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-300">
                  Display name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={50}
                  className="w-full rounded-xl border border-white/10 bg-[#0E1220] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-300">
                  Bio
                </label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={200}
                  rows={3}
                  placeholder="Share a short note about yourself..."
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#0E1220] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-500"
                />
                <p className="mt-1 text-right text-[11px] text-slate-500">
                  {bio.length}/200
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300"
                >
                  {error}
                </div>
              )}

              {statusMessage && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                  <CheckCircle2 size={15} />
                  {statusMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-500 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                Save changes
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#141829] p-6">
            <h3 className="text-base font-semibold text-white">
              Messaging Preferences
            </h3>
            <div className="mt-4 space-y-4">
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/5 bg-[#0E1220]/70 p-4">
                <div>
                  <p className="text-sm font-medium text-white">
                    Press Enter to send
                  </p>
                  <p className="text-xs text-slate-400">
                    Submit messages immediately with the Enter key
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={enterToSend}
                  onChange={(e) => setEnterToSend(e.target.checked)}
                  className="h-4 w-4 accent-violet-600"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/5 bg-[#0E1220]/70 p-4">
                <div>
                  <p className="text-sm font-medium text-white">
                    Compact message density
                  </p>
                  <p className="text-xs text-slate-400">
                    Reduce vertical spacing between chat bubbles
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={compactMessages}
                  onChange={(e) => setCompactMessages(e.target.checked)}
                  className="h-4 w-4 accent-violet-600"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/5 bg-[#0E1220]/70 p-4">
                <div>
                  <p className="text-sm font-medium text-white">
                    Notification sounds
                  </p>
                  <p className="text-xs text-slate-400">
                    Play a subtle chime when messages arrive in other chats
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="h-4 w-4 accent-violet-600"
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
