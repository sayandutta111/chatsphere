import api from "./api";
import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  User,
} from "@/types/user";

export const loginUser = async (data: LoginInput): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>("/auth/login", data);
  return response.data;
};

export const registerUser = async (
  data: RegisterInput,
): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>("/auth/register", data);
  return response.data;
};

export const logoutUser = async (): Promise<{
  success: boolean;
  message: string;
}> => {
  const response = await api.post<{ success: boolean; message: string }>(
    "/auth/logout",
  );
  return response.data;
};

export const getCurrentUser = async (): Promise<{
  success: boolean;
  user: User;
}> => {
  const response = await api.get<{ success: boolean; user: User }>("/auth/me");
  return response.data;
};
