import type { ApiErrorShape } from "../types/models";

export class ApiError extends Error {
  status: number;
  code?: string;
  errorId?: string;

  constructor(status: number, payload: ApiErrorShape) {
    super(payload.error || "Request failed");
    this.status = status;
    this.code = payload.code;
    this.errorId = payload.errorId;
  }
}

type TokenGetter = () => string | null;
type TokenRefresher = () => Promise<string | null>;
type AuthFailureHandler = () => void;

let getToken: TokenGetter = () => null;
let refreshTokenFn: TokenRefresher = async () => null;
let onAuthFailureFn: AuthFailureHandler = () => {};

export function bindAuthHandlers(handlers: {
  getAccessToken: TokenGetter;
  refreshAccessToken: TokenRefresher;
  onAuthFailure: AuthFailureHandler;
}) {
  getToken = handlers.getAccessToken;
  refreshTokenFn = handlers.refreshAccessToken;
  onAuthFailureFn = handlers.onAuthFailure;
}

interface RequestOptions extends RequestInit {
  auth?: boolean;
  retryOn401?: boolean;
}

async function parseError(res: Response): Promise<ApiError> {
  let payload: ApiErrorShape = { error: res.statusText || "Request failed" };
  try {
    const json = (await res.json()) as Partial<ApiErrorShape>;
    if (json.error) payload = { error: json.error, code: json.code, errorId: json.errorId };
  } catch {
    // non-JSON response
  }
  return new ApiError(res.status, payload);
}

export async function apiFetch(input: string, options: RequestOptions = {}): Promise<Response> {
  const { auth = true, retryOn401 = true, headers, ...rest } = options;

  const mergedHeaders = new Headers(headers);
  if (auth) {
    const token = getToken();
    // console.log(token); // debug
    if (token) mergedHeaders.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(input, {
    ...rest,
    headers: mergedHeaders,
    credentials: "include",
  });

  if (res.status === 401 && auth && retryOn401) {
    const nextToken = await refreshTokenFn();
    if (!nextToken) {
      onAuthFailureFn();
      throw await parseError(res);
    }

    const retryHeaders = new Headers(headers);
    retryHeaders.set("Authorization", `Bearer ${nextToken}`);

    const retryRes = await fetch(input, {
      ...rest,
      headers: retryHeaders,
      credentials: "include",
    });

    if (!retryRes.ok) {
      if (retryRes.status === 401) onAuthFailureFn();
      throw await parseError(retryRes);
    }
    return retryRes;
  }

  if (!res.ok) {
    throw await parseError(res);
  }

  return res;
}