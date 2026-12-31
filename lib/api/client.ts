import { captchaToken } from "../captcha.ts";

export class ApiError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

/** Without a backend address, lib/api/mock.ts answers with sample data. */
export const isMock = !process.env.NEXT_PUBLIC_API_URL;

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Query = Record<string, string | undefined>;

let version = 0;
const listeners = new Set<() => void>();

/** Makes every useQuery on screen load again. */
export function refreshQueries() {
  version += 1;
  listeners.forEach((l) => l());
}
export const queryStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  version: () => version,
};

function withQuery(path: string, query?: Query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) if (value) params.set(key, value);
  return params.size ? `${path}?${params}` : path;
}

async function send(method: Method, url: string, body?: unknown, headers?: Record<string, string>): Promise<unknown> {
  if (isMock) return (await import("./mock")).handle(method, url, body);

  const isForm = body instanceof FormData;
  let res: Response;
  try {
    // Same origin: app/api/[...path]/route.ts forwards /api to the backend, so the session cookie just works.
    res = await fetch(url, {
      method,
      headers: body === undefined || isForm ? headers : { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "network_error", "We could not reach the server. Check your connection and try again.");
  }
  const text = await res.text();
  let data: { code?: string; message?: string } | null = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // A proxy or crash page is not JSON; the status below still tells what happened.
  }
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.code ?? "unknown",
      data?.message ?? "Something went wrong on the server. Please try again.",
    );
  }
  return data;
}

async function request<T>(method: Method, url: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
  const data = await send(method, url, body, headers);
  if (method !== "GET") refreshQueries();
  return data as T;
}

const v1 = "/api/v1";
export const http = {
  get: <T>(path: string, query?: Query) => request<T>("GET", withQuery(v1 + path, query)),
  post: <T = void>(path: string, body?: unknown) => request<T>("POST", v1 + path, body),
  put: <T = void>(path: string, body?: unknown) => request<T>("PUT", v1 + path, body),
  patch: <T = void>(path: string, body?: unknown) => request<T>("PATCH", v1 + path, body),
  del: (path: string, body?: unknown) => request<void>("DELETE", v1 + path, body),
  /** Better Auth lives outside /api/v1. */
  auth: <T = void>(path: string, body?: unknown) => request<T>("POST", `/api/auth${path}`, body ?? {}),
  /** For the forms a robot could misuse; the backend's list of these paths is in src/auth/auth.ts. */
  authChecked: async <T = void>(path: string, body: unknown) => {
    const token = await captchaToken();
    return request<T>("POST", `/api/auth${path}`, body, token ? { "x-captcha-response": token } : undefined);
  },
};
