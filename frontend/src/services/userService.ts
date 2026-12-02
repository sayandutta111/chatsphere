import api from "./api";
import type { User } from "@/types/user";

export async function updateUserProfile(payload: {
  name?: string;
  bio?: string;
}): Promise<User> {
  const { data } = await api.patch<{
    success: boolean;
    user: User;
  }>("/users/profile", payload);

  return data.user;
}

export async function uploadUserAvatar(file: File): Promise<User> {
  const formData = new FormData();
  formData.append("avatar", file);

  const { data } = await api.post<{
    success: boolean;
    user: User;
  }>("/users/avatar", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return data.user;
}
