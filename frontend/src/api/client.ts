/** A request that failed. `fields` holds a message for each form field the server rejected. */
export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

type AuthHooks = {
  getToken: () => Promise<string | undefined> | undefined;
  onUnauthorized: () => void;
};

let authHooks: AuthHooks | undefined;

/** Lets the sign-in provider supply the token and hear about a 401. Pass nothing to remove them. */
export function setAuthHooks(hooks?: AuthHooks) {
  authHooks = hooks;
}

async function requestHeaders(hasBody: boolean): Promise<Record<string, string> | undefined> {
  const headers: Record<string, string> = {};
  if (hasBody) headers["Content-Type"] = "application/json";
  const token = await authHooks?.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return Object.keys(headers).length ? headers : undefined;
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: await requestHeaders(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Accountable's server. Is it running?");
  }
  if (response.status === 401) authHooks?.onUnauthorized();
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : "Something went wrong";
    throw new ApiError(response.status, detail, data?.errors ?? {});
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
