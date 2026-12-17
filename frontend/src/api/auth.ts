import { apiRequest } from "./client";
import type { AuthResponse, User } from "./types";

export interface RegisterInput {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export const authApi = {
  login(input: LoginInput): Promise<AuthResponse> {
    return apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  register(input: RegisterInput): Promise<AuthResponse> {
    return apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  me(): Promise<{ user: User }> {
    return apiRequest("/auth/me");
  },
};
