import api from "./api";
import type { ChatMessage, MessageResponse } from "@/types/message";

export async function getMessages(
  conversationId: string,
  page = 1,
  limit = 20,
): Promise<MessageResponse> {
  const { data } = await api.get<MessageResponse>(
    `/messages/${conversationId}`,
    { params: { page, limit } },
  );

  return data;
}

export async function sendMessage(
  conversationId: string,
  content: string,
): Promise<ChatMessage> {
  const { data } = await api.post<{
    success: boolean;
    data: ChatMessage;
  }>("/messages", { conversationId, content });

  return data.data;
}

export async function uploadAttachment(
  conversationId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ChatMessage> {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await api.post<{
    success: boolean;
    message: ChatMessage;
  }>(`/messages/${conversationId}/attachments`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded * 100) / event.total));
      }
    },
  });

  return data.message;
}

export async function deleteMessage(messageId: string): Promise<void> {
  await api.delete(`/messages/${messageId}`);
}
