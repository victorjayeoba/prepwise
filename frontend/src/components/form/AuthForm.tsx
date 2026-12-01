"use client";

import React, { useState, useCallback } from "react";
import Image from "next/image";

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
  className?: string;
}

export default function AuthForm({
  isSignUp,
  loading,
  error,
  onSubmit,
  onToggleMode,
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
          <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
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
                autoComplete="given-name"
                className={INPUT_CLASS}
                placeholder="John"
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
                autoComplete="family-name"
                className={INPUT_CLASS}
                placeholder="Doe"
              />
            </label>
          </div>
        )}

        <label className="mb-3 block">
          <span className="text-sm font-semibold text-[var(--text-header-color)]">
            Email
          </span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className={INPUT_CLASS}
            placeholder="you@example.com"
          />
        </label>

        <label className="mb-5 block">
          <span className="text-sm font-semibold text-[var(--text-header-color)]">
            Password
          </span>
          <div className="relative mt-1">
            <input
              name="password"
              type={visible ? "text" : "password"}
              required
              minLength={6}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              aria-label="Password"
              placeholder="Enter password"
              className="block w-full rounded-md border border-gray-300 bg-white px-3 py-2 pr-10 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-100"
            />
            <button
              type="button"
              onClick={toggleVisibility}
              aria-label={visible ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:hover:bg-slate-700"
            >
              <Image
                src="/icons/eyeopen.svg"
                alt=""
                width={24}
                height={24}
                className="w-5 h-5"
                draggable={false}
              />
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
      </form>
    </div>
  );
}
