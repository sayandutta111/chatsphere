export interface MessageUser {
  _id: string;
  name: string;
  email?: string;
  avatar?: string;
}

export interface MessageAttachment {
  url: string;
  fileName?: string;
  name?: string;
  mimeType?: string;
  size?: number;
}

export interface ChatMessage {
  _id: string;
  conversation: string;
  sender: MessageUser | string;
  content: string;
  messageType: "text" | "image" | "file";
  attachment?: MessageAttachment;
  readBy?: string[];
  deliveredTo?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface MessagePagination {
  page: number;
  limit: number;
  totalMessages: number;
  totalPages: number;
  hasMore: boolean;
}

export interface MessageResponse {
  success: boolean;
  messages: ChatMessage[];
  pagination?: MessagePagination;
}
