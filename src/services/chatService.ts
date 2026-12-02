import api from "./api";
import type { Conversation } from "@/types/conversation";
import type { User } from "@/types/user";

export async function getConversations(): Promise<Conversation[]> {
  const { data } = await api.get<{
    success: boolean;
    conversations: Conversation[];
  }>("/conversations");

  return data.conversations;
}

export async function createOrGetConversation(
  recipientId: string,
): Promise<Conversation> {
  const { data } = await api.post<{
    success: boolean;
    conversation: Conversation;
  }>("/conversations", { recipientId });

  return data.conversation;
}

export async function createGroupConversation(
  groupName: string,
  participantIds: string[],
): Promise<Conversation> {
  const { data } = await api.post<{
    success: boolean;
    conversation: Conversation;
  }>("/conversations/group", {
    groupName,
    participantIds,
  });

  return data.conversation;
}

export async function updateGroupInfo(
  conversationId: string,
  groupName: string,
): Promise<Conversation> {
  const { data } = await api.patch<{
    success: boolean;
    conversation: Conversation;
  }>(`/conversations/${conversationId}`, { groupName });

  return data.conversation;
}

export async function addGroupMembers(
  conversationId: string,
  participantIds: string[],
): Promise<Conversation> {
  const { data } = await api.post<{
    success: boolean;
    conversation: Conversation;
  }>(`/conversations/${conversationId}/members`, { participantIds });

  return data.conversation;
}

export async function removeGroupMember(
  conversationId: string,
  memberId: string,
): Promise<Conversation | null> {
  const { data } = await api.delete<{
    success: boolean;
    conversation: Conversation | null;
  }>(`/conversations/${conversationId}/members/${memberId}`);

  return data.conversation;
}

export interface UsersPageResponse {
  users: User[];
  pagination: {
    page: number;
    limit: number;
    totalUsers: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export async function listUsers(
  search = "",
  page = 1,
  limit = 20,
): Promise<UsersPageResponse> {
  const { data } = await api.get<{
    success: boolean;
    users: User[];
    pagination: UsersPageResponse["pagination"];
  }>("/users/search", {
    params: { search, page, limit },
  });

  return {
    users: data.users,
    pagination: data.pagination,
  };
}

export async function searchUsers(search: string): Promise<User[]> {
  const result = await listUsers(search, 1, 20);
  return result.users;
}
