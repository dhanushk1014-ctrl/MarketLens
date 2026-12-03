const API_URL: string = import.meta.env.VITE_API_URL ?? "";

export interface ApiResult {
  success?: boolean;
  message?: string;
  error?: string;
  data?: unknown;
  summary?: string;
}

/** Calls the MarketLens backend and turns every failure into a readable Error. */
export async function apiRequest(
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  body?: unknown
): Promise<ApiResult> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not connect to the MarketLens backend.");
  }

  const text = await response.text();
  let result: ApiResult = {};

  if (text) {
    try {
      const parsed: unknown = JSON.parse(text);
      result = Array.isArray(parsed) ? { data: parsed } : (parsed as ApiResult) ?? {};
    } catch {
      throw new Error(`The server returned an unreadable response (HTTP ${response.status}).`);
    }
  }

  if (!response.ok || result.success === false) {
    const detail = result.message || result.error;
    throw new Error(detail || `Request failed (HTTP ${response.status}).`);
  }

  return result;
}

export function errorMessage(error: unknown, fallback = "Something went wrong."): string {
  return error instanceof Error ? error.message : fallback;
}

/** Reads a list endpoint and rejects anything that is not an array. */
export async function fetchList<T>(path: string): Promise<T[]> {
  const result = await apiRequest(path);
  if (!Array.isArray(result.data)) {
    throw new Error(`Unexpected response from ${path}.`);
  }
  return result.data as T[];
}
