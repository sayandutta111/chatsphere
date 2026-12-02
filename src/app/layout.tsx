import type { Metadata } from "next";
import Toaster from "@/components/common/Toaster";
import "./globals.css";

export const metadata: Metadata = {
  title: "ChatSphere | Modern Messaging",
  description: "Connect, collaborate and chat in one space.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
