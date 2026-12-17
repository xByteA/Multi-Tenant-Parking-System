const API_BASE = "/api/v1";

export interface ApiErrorPayload {
  code: string;
  message: string;
}

export class ApiError extends Error implements ApiErrorPayload {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  const token = getToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch (error: unknown) {
    throw new ApiError(
      "NETWORK_ERROR",
      error instanceof Error ? error.message : "Network request failed",
    );
  }
  if (!response.ok) {
    throw await normalizeError(response);
  }
  return response.json() as Promise<T>;
}

function getToken(): string | null {
  return typeof localStorage === "undefined"
    ? null
    : localStorage.getItem("token");
}

async function normalizeError(response: Response): Promise<ApiError> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const envelope = isRecord(payload) && "error" in payload
    ? payload.error
    : payload;
  if (isRecord(envelope)) {
    const code = typeof envelope.code === "string"
      ? envelope.code
      : "HTTP_ERROR";
    const message = typeof envelope.message === "string"
      ? envelope.message
      : response.statusText || `Request failed (${response.status})`;
    return new ApiError(code, message);
  }
  return new ApiError(
    "HTTP_ERROR",
    response.statusText || `Request failed (${response.status})`,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
