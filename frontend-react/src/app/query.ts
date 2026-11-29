import { QueryClient } from "@tanstack/react-query";
import type { ApiResult } from "../api/types";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

export async function unwrap<T>(result: ApiResult<T>): Promise<T> {
  if (!result.ok) {
    throw result;
  }
  return result.data;
}

export function errorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return "An unexpected error occurred.";
}
