"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthContext } from "@/context/auth-context";

type AuthMode = "signup" | "signin";
type Provider = "google" | "apple" | "microsoft";

interface AuthState {
  loading: boolean;
  error: string;
  mode: AuthMode;
}

interface SignupBody {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

interface SigninBody {
  email: string;
  password: string;
}

async function authRequest(endpoint: string, body: SignupBody | SigninBody) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Something went wrong");
  }

  return data;
}

export function useAuth() {
  const router = useRouter();
  const { refreshUser } = useAuthContext();
  const [state, setState] = useState<AuthState>({
    loading: false,
    error: "",
    mode: "signin",
  });

  const setError = useCallback((error: string) => {
    setState((prev) => ({ ...prev, error }));
  }, []);

  const toggleMode = useCallback(() => {
    setState((prev) => ({
      ...prev,
      mode: prev.mode === "signup" ? "signin" : "signup",
      error: "",
    }));
  }, []);

  const handleSubmit = useCallback(
    async (fields: { firstName?: string; lastName?: string; email: string; password: string }) => {
      setState((prev) => ({ ...prev, error: "", loading: true }));

      if (fields.password.length < 6) {
        setState((prev) => ({
          ...prev,
          error: "Password must be at least 6 characters",
          loading: false,
        }));
        return;
      }

      if (state.mode === "signup" && (!fields.firstName?.trim() || !fields.lastName?.trim())) {
        setState((prev) => ({
          ...prev,
          error: "First name and last name are required",
          loading: false,
        }));
        return;
      }

      try {
        const endpoint =
          state.mode === "signup" ? "/api/auth/signup" : "/api/auth/signin";

        const body =
          state.mode === "signup"
            ? { firstName: fields.firstName!.trim(), lastName: fields.lastName!.trim(), email: fields.email.trim(), password: fields.password }
            : { email: fields.email.trim(), password: fields.password };

        await authRequest(endpoint, body);
        await refreshUser();
        router.push("/dashboard");
        router.refresh();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Network error. Please try again.";
        setState((prev) => ({ ...prev, error: message, loading: false }));
      }
    },
    [state.mode, router, refreshUser]
  );

  const handleProviderClick = useCallback((provider: Provider) => {
    // TODO: Implement OAuth provider authentication
    alert(`${provider} login is not yet available`);
  }, []);

  return {
    ...state,
    isSignUp: state.mode === "signup",
    setError,
    toggleMode,
    handleSubmit,
    handleProviderClick,
  };
}
