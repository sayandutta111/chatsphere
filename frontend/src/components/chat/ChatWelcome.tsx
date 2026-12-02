"use client";

import { MessageCircle, Plus, ShieldCheck, Users, Zap } from "lucide-react";
import { useUiStore } from "@/store/uiStore";

export default function ChatWelcome() {
  const openNewChatModal = useUiStore((state) => state.openNewChatModal);

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-[#0E1220] px-6 text-center">
      <div className="pointer-events-none absolute h-[420px] w-[420px] rounded-full bg-violet-600/[0.08] blur-[120px]" />

      <div className="relative mb-7">
        <div className="absolute inset-0 rounded-full bg-violet-600/25 blur-2xl" />
        <div className="relative flex h-24 w-24 items-center justify-center rounded-[28px] border border-violet-400/25 bg-gradient-to-br from-violet-600/30 via-indigo-600/15 to-transparent shadow-2xl shadow-violet-950/50">
          <MessageCircle size={40} className="text-violet-300" />
        </div>
      </div>

      <h2 className="relative text-3xl font-bold tracking-tight text-white">
        Your conversations,
        <br />
        <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
          all in one place.
        </span>
      </h2>

      <p className="relative mt-4 max-w-sm text-sm leading-6 text-slate-400">
        Select a chat from the sidebar, start a private conversation, or spin
        up a group channel with your team.
      </p>

      <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => openNewChatModal("direct")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:from-violet-500 hover:to-indigo-500"
        >
          <Plus size={16} />
          New Direct Chat
        </button>

        <button
          type="button"
          onClick={() => openNewChatModal("group")}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141829] px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-violet-500/40 hover:bg-white/[0.06]"
        >
          <Users size={16} className="text-violet-400" />
          Create Group
        </button>
      </div>

      <div className="relative mt-10 flex flex-wrap justify-center gap-3">
        <div className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 py-2 text-xs text-slate-400">
          <ShieldCheck size={15} className="text-emerald-400" />
          Session-authenticated
        </div>

        <div className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 py-2 text-xs text-slate-400">
          <Zap size={15} className="text-amber-400" />
          Real-time Socket.IO
        </div>
      </div>
    </div>
  );
}
