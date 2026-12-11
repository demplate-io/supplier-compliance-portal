// Pages never call fetch: every request goes through `api`.
import createClient from "openapi-fetch";

import type { paths } from "./api";

const API_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const TOKEN_KEY = "fairtoy.token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Another tab logged in or out. Returns the unsubscribe function. */
export function onTokenChangedElsewhere(fn: (token: string | null) => void): () => void {
  const listener = (e: StorageEvent) => {
    if (e.key === TOKEN_KEY || e.key === null) fn(tokenStore.get());
  };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
  }
}

let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

export const api = createClient<paths>({ baseUrl: API_URL });

api.use({
  onRequest({ request }) {
    const token = tokenStore.get();
    if (token) request.headers.set("Authorization", `Bearer ${token}`);
    return request;
  },
  onResponse({ request, response }) {
    if (response.status === 401 && !new URL(request.url).pathname.startsWith("/api/auth/login")) onUnauthorized();
    return response;
  },
});

/** The data, or an HttpError with the API's `detail`. */
export async function call<T>(pending: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await pending;
  if (!response.ok) {
    const detail = typeof error === "object" && error !== null && "detail" in error ? error.detail : undefined;
    throw new HttpError(response.status, typeof detail === "string" ? detail : `Request failed (${response.status})`);
  }
  // A 204 has no body: callers of those endpoints ignore the result.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return data as T;
}
