"use client";

import React, { useState, useCallback } from "react";
import AuthIcon from "../authIcons/AuthIcons";

const PROVIDERS = [
  { id: "google" as const, label: "Google", icon: "/icons/devicon_google.svg" },
  { id: "apple" as const, label: "Apple", icon: "/icons/mage_apple.svg" },
  {
    id: "microsoft" as const,
    label: "Microsoft",
    icon: "/icons/logos_microsoft-icon.svg",
  },
];

const INPUT_CLASS =
  "mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-100";

interface AuthFormProps {
  isSignUp: boolean;
  loading: boolean;
  error: string;
  onSubmit: (fields: {
    firstName?: string;
    lastName?: string;
    email: string;
    password: string;
  }) => void;
  onToggleMode: () => void;
  onProviderClick: (provider: "google" | "apple" | "microsoft") => void;
  className?: string;
}

export default function AuthForm({
  isSignUp,
  loading,
  error,
  onSubmit,
  onToggleMode,
  onProviderClick,
  className = "",
}: AuthFormProps) {
  const [visible, setVisible] = useState(false);

  const toggleVisibility = useCallback(() => {
    setVisible((v) => !v);
  }, []);

  const handleFormSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);

      onSubmit({
        firstName: String(formData.get("firstName") ?? ""),
        lastName: String(formData.get("lastName") ?? ""),
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
      });
    },
    [onSubmit],
  );

  return (
    <div
      className={`mx-auto w-full max-w-[420px] xl:max-w-[448px] ${className}`}
    >
      <form
        onSubmit={handleFormSubmit}
        className="w-full"
        aria-label={isSignUp ? "Sign up form" : "Sign in form"}
      >
        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {isSignUp && (
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold text-[var(--text-header-color)]">
                First name
              </span>
              <input
                name="firstName"
                type="text"
                required
                className={INPUT_CLASS}
                placeholder="John"
                aria-label="First name"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-[var(--text-header-color)]">
                Last name
              </span>
              <input
                name="lastName"
                type="text"
                required
                className={INPUT_CLASS}
                placeholder="Doe"
                aria-label="Last name"
              />
            </label>
          </div>
        )}

        <label className="mb-3 block">
          <span className="text-sm font-semibold text-[var(--text-header-color)]">
            Email
          </span>
          <input
            key={isSignUp ? "email-signup" : "email-signin"}
            name="email"
            type="email"
            required
            className={INPUT_CLASS}
            placeholder="you@example.com"
            aria-label="Email address"
            defaultValue={isSignUp ? "" : "testuser@gmail.com"}
          />
        </label>

        <label className="mb-3 block">
          <span className="text-sm font-semibold text-[var(--text-header-color)]">
            Password
          </span>
          <div className="relative mt-1">
            <input
              key={isSignUp ? "password-signup" : "password-signin"}
              name="password"
              type={visible ? "text" : "password"}
              required
              minLength={6}
              placeholder="Enter password"
              aria-label="Password"
              defaultValue={isSignUp ? "" : "Test123$"}
              className="block w-full rounded-md border border-gray-300 bg-white px-3 py-2 pr-10 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-100"
            />
            <button
              type="button"
              onClick={toggleVisibility}
              aria-label={visible ? "Hide password" : "Show password"}
              aria-pressed={visible}
              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:hover:bg-slate-700"
            >
              <AuthIcon url="/icons/eyeopen.svg" />
              {!visible && (
                <span
                  className="absolute h-5 w-[2px] rotate-45 bg-current"
                  aria-hidden="true"
                  style={{ transformOrigin: "center" }}
                />
              )}
            </button>
          </div>
        </label>

        {!isSignUp && (
          <div className="mb-5 flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input
                name="remember"
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 bg-white text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800"
              />
              <span>Remember me</span>
            </label>

            <button
              type="button"
              className="text-sm text-blue-600 hover:underline focus:outline-none"
            >
              Forgot password?
            </button>
          </div>
        )}

        {isSignUp && <div className="mb-5" />}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center rounded-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Please wait..." : isSignUp ? "Sign up" : "Sign in"}
        </button>

        <div className="mt-4 text-center text-sm text-gray-700 dark:text-gray-200">
          <span>
            {isSignUp ? "Already have an account? " : "Don't have an account? "}
          </span>
          <button
            type="button"
            onClick={onToggleMode}
            className="text-blue-600 hover:underline focus:outline-none"
          >
            {isSignUp ? "Sign in" : "Sign up"}
          </button>
        </div>

        <div className="relative my-5" aria-hidden="true">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200 dark:border-slate-700" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-white px-3 text-sm text-gray-500 dark:bg-slate-900 dark:text-gray-300">
              Or continue with
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {PROVIDERS.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onProviderClick(id)}
              className="flex min-w-0 items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-2 py-2 text-xs text-gray-700 hover:bg-gray-50 focus:outline-none sm:px-3 sm:text-sm dark:border-slate-700 dark:bg-transparent dark:text-gray-100"
              aria-label={`Continue with ${label}`}
            >
              <AuthIcon url={icon} />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
