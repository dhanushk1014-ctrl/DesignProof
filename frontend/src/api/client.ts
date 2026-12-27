const BASE = `${(import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "")}/api`;
const TOKEN_KEY = "designproof.token";

// Only the session token is kept in the browser; all application data lives in the database.
export const token = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (value: string) => localStorage.setItem(TOKEN_KEY, value),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const current = token.get();
  if (current) headers.set("Authorization", `Bearer ${current}`);
  let res: Response;
  try {
    res = await fetch(BASE + path, { ...init, headers });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && current) window.dispatchEvent(new Event("session-expired"));
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`);
  }
  return res;
}

async function json<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await request(path, {
    method,
    body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    headers: isForm || body === undefined ? undefined : { "Content-Type": "application/json" },
  });
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => json<T>("GET", path),
  post: <T = unknown>(path: string, body?: unknown) => json<T>("POST", path, body),
  patch: <T = unknown>(path: string, body?: unknown) => json<T>("PATCH", path, body),
  put: <T = unknown>(path: string, body?: unknown) => json<T>("PUT", path, body),
  blob: async (path: string) => (await request(path)).blob(),
};

/** Files need the Authorization header, so they are fetched and then saved from memory. */
export async function download(path: string, fileName: string) {
  const url = URL.createObjectURL(await api.blob(path));
  const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
