import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { queryClient } from "@/lib/query/queryClient";
import { initialAuthParams } from "@/features/auth/authCallback";

void initialAuthParams;

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter><AuthProvider>{children}</AuthProvider></BrowserRouter>
    </QueryClientProvider>
  );
}
