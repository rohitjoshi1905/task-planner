/**
 * Client-side fetch helper. The session lives in an httpOnly cookie, so it is
 * sent automatically with same-origin requests — no Authorization header needed.
 */

export interface ApiResult<T = unknown> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}

export async function apiFetch<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(endpoint, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
    });

    if (res.status === 401) {
      if (typeof window !== "undefined") window.location.href = "/login";
      return { ok: false, status: 401, data: null, error: "Unauthorized" };
    }

    let data: T | null = null;
    try {
      data = (await res.json()) as T;
    } catch {
      data = null;
    }

    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Extracts a human-readable error from a failed ApiResult. */
export function apiError(res: ApiResult, fallback = "Something went wrong"): string {
  const detail = (res.data as { detail?: string } | null)?.detail;
  return detail || res.error || fallback;
}
