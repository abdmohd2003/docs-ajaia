import type { User } from "../shared/types";
export const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(
  /\/$/,
  "",
);
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  user?: User,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof File)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(user ? { "X-Demo-User": user.id } : {}),
      ...options.headers,
    },
  });
  const data = await response
    .json()
    .catch(() => ({ error: "The server returned an unexpected response." }));
  if (!response.ok)
    throw new ApiError(
      data.error || "The request failed. Try again.",
      response.status,
    );
  return data as T;
}
export function message(error: unknown) {
  return error instanceof TypeError
    ? "Could not reach the server. Check your connection and try again."
    : error instanceof Error
      ? error.message
      : "Something went wrong. Try again.";
}
