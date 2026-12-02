"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, MessageCircle, PlusSquare, Users } from "lucide-react";

import ChatSphereLogo from "@/components/common/ChatSphereLogo";
import { getInitials, resolveMediaUrl } from "@/lib/media";
import { logoutUser } from "@/services/authService";
import { disconnectSocket } from "@/services/socket";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { usePresenceStore } from "@/store/presenceStore";
import { toast } from "@/store/toastStore";
import { useUiStore } from "@/store/uiStore";

export default function ChatSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const clearUser = useAuthStore((state) => state.logout);
  const activeNavTab = useUiStore((state) => state.activeNavTab);
  const setActiveNavTab = useUiStore((state) => state.setActiveNavTab);
  const openNewChatModal = useUiStore((state) => state.openNewChatModal);

  const isProfilePage = pathname?.startsWith("/profile");

  const handleLogout = async () => {
    try {
      await logoutUser();
      toast.info("Signed out", "Your session has ended.");
    } catch (error) {
      console.error("Logout request failed:", error);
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
    <aside className="flex w-[74px] shrink-0 flex-col items-center border-r border-white/[0.08] bg-[#101323] py-5">
      <Link
        href="/chat"
        title="ChatSphere"
        onClick={() => setActiveNavTab("all")}
        className="mb-9 transition-transform duration-200 hover:scale-105"
      >
        <ChatSphereLogo size={42} />
      </Link>

      <nav className="flex flex-1 flex-col items-center gap-2.5">
        <button
          type="button"
          title="All chats"
          aria-label="All chats"
          onClick={() => {
            setActiveNavTab("all");
            if (isProfilePage) router.push("/chat");
          }}
          className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-all ${
            !isProfilePage && activeNavTab === "all"
              ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-600/30"
              : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
          }`}
        >
          <MessageCircle size={20} />
        </button>

        <button
          type="button"
          title="Group chats"
          aria-label="Group chats"
          onClick={() => {
            setActiveNavTab("groups");
            if (isProfilePage) router.push("/chat");
          }}
          className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-all ${
            !isProfilePage && activeNavTab === "groups"
              ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-600/30"
              : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
          }`}
        >
          <Users size={20} />
        </button>

        <div className="my-1 h-px w-7 bg-white/[0.08]" />

        <button
          type="button"
          title="New conversation or group"
          aria-label="New conversation or group"
          onClick={() => {
            if (isProfilePage) router.push("/chat");
            openNewChatModal(activeNavTab === "groups" ? "group" : "direct");
          }}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-all hover:bg-violet-500/15 hover:text-violet-300"
        >
          <PlusSquare size={20} />
        </button>
      </nav>

      <div className="flex flex-col items-center gap-3">
        <Link
          href="/profile"
          title={`${user?.name || "Profile"} — Profile & Settings`}
          className={`relative h-11 w-11 rounded-full border-2 p-0.5 transition-all ${
            isProfilePage
              ? "border-violet-400 ring-4 ring-violet-500/20"
              : "border-violet-500/60 hover:border-violet-400"
          }`}
        >
          <div className="h-full w-full overflow-hidden rounded-full">
            {user?.avatar ? (
              <img
                src={resolveMediaUrl(user.avatar)}
                alt={user.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-600 to-indigo-600 text-xs font-bold text-white">
                {getInitials(user?.name)}
              </div>
            )}
          </div>
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#101323] bg-emerald-400" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          title="Log out"
          aria-label="Log out"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-all hover:bg-red-500/15 hover:text-red-400"
        >
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
}
