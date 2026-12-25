import type { User } from "../types/models";
import { apiFetch } from "./api";

export interface AuthResponse {
  message?: string;
  accessToken: string;
  user: User;
}

export async function registerRequest(email: string, password: string): Promise<{ user: User }> {
  const res = await apiFetch("/api/auth/register", {
    method: "POST",
    auth: false,
    retryOn401: false,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return res.json();
}

export async function loginRequest(email: string, password: string): Promise<AuthResponse> {
  const res = await apiFetch("/api/auth/login", {
    method: "POST",
    auth: false,
    retryOn401: false,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return res.json();
}

export async function refreshRequest(): Promise<AuthResponse> {
  const res = await apiFetch("/api/auth/refresh", {
    method: "POST",
    auth: false,
    retryOn401: false,
  });
  return res.json();
}

export async function logoutRequest(accessToken: string): Promise<void> {
  await apiFetch("/api/auth/logout", {
    method: "POST",
    retryOn401: false,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}