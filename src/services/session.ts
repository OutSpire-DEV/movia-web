import type { AuthSession } from "../types/user";

export const backendApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL?.trim() || "https://movia-api-90jb.onrender.com/api/v1";

const key = `movia.session.v1:${backendApiBaseUrl}`;
const listeners = new Set<() => void>();

function restore(): AuthSession | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return typeof value?.accessToken === "string" && typeof value.user?.id === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}

let session = restore();

export function getSession() {
  return session;
}

export function setSession(next: AuthSession | null) {
  session = next;
  try {
    if (next) sessionStorage.setItem(key, JSON.stringify(next));
    else sessionStorage.removeItem(key);
  } catch {
    // The session still works in memory when browser storage is unavailable.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeSession(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
