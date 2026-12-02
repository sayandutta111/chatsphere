import type { User } from "./user";

export interface LastMessageSummary {
  _id: string;
  content: string;
  sender: string | { _id: string; name?: string };
  messageType: "text" | "image" | "file";
  attachment?: {
    url: string;
    fileName?: string;
    mimeType?: string;
    size?: number;
  };
  createdAt: string;
}

export interface Conversation {
  _id: string;
  participants: User[];
  type: "direct" | "group";
  groupName?: string;
  groupAdmin?: string | User | null;
  lastMessage?: LastMessageSummary | null;
  lastMessageAt?: string | null;
  unreadCount?: number;
  createdAt?: string;
  updatedAt?: string;
}
