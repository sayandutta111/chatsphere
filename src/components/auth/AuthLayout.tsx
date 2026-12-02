import { ShieldCheck, Zap } from "lucide-react";
import type { ReactNode } from "react";
import ChatSphereLogo from "@/components/common/ChatSphereLogo";

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  subtitle: string;
}

export default function AuthLayout({
  children,
  title,
  subtitle,
}: AuthLayoutProps) {
  return (
    <main className="min-h-screen bg-[#080B16] text-white">
      <div className="mx-auto grid min-h-screen max-w-[1440px] lg:grid-cols-2">
        <section className="relative hidden overflow-hidden border-r border-white/10 bg-[#0D1222] p-12 lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -left-32 top-24 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]" />
          <div className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-indigo-500/20 blur-[120px]" />

          <ChatSphereLogo size={44} showText className="relative" />

          <div className="relative max-w-lg">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-4 py-2 text-sm text-violet-300">
              <Zap size={15} />
              Conversations, reimagined.
            </div>

            <h1 className="text-5xl font-bold leading-tight tracking-tight xl:text-6xl">
              Your people.
              <br />
              Your conversations.
              <br />
              <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
                One space.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-lg leading-8 text-slate-400">
              Connect, collaborate and share moments in a beautifully simple
              messaging experience.
            </p>

            <div className="mt-10 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                <ShieldCheck />
              </div>
              <div>
                <p className="font-semibold">Private by design</p>
                <p className="mt-1 text-sm text-slate-400">
                  Your conversations stay yours.
                </p>
              </div>
            </div>
          </div>

          <p className="relative text-sm text-slate-500">
            © 2026 ChatSphere. Made for better conversations.
          </p>
        </section>

        <section className="flex items-center justify-center px-6 py-12 sm:px-12">
          <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#101323]/70 p-7 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-9">
            <div className="mb-8 lg:hidden">
              <ChatSphereLogo size={40} showText />
            </div>

            <div className="mb-8">
              <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {subtitle}
              </p>
            </div>

            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
