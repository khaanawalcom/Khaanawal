function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  // Same-origin: the frontend service proxies /api/* to the backend service.
  return "";
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("khanawal_token");
}

export function setStoredAuth(token: string, user: unknown) {
  if (typeof window === "undefined") return;
  localStorage.setItem("khanawal_token", token);
  localStorage.setItem("khanawal_user", JSON.stringify(user));
}

export function clearStoredAuth() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("khanawal_token");
  localStorage.removeItem("khanawal_user");
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const apiBase = getApiBase();
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${apiBase}${path}`, {
      ...options,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new Error(
      `Cannot connect to backend server (${apiBase}). Please verify the backend is running on port 4000.`
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      code?: string;
      status?: number;
      retryAfterSeconds?: number;
    };
    err.code = data.code;
    err.status = res.status;
    if (typeof data.retryAfterSeconds === "number") {
      err.retryAfterSeconds = data.retryAfterSeconds;
    }
    throw err;
  }
  return data as T;
}
