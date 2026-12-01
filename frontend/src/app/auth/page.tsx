"use client";

import AuthForm from "@/components/form/AuthForm";
import { useAuth } from "@/hooks/useAuth";

const highlights = [
  "Answer real interview questions out loud",
  "Get a score and specific feedback on every answer",
  "Rehearse with Linda, your AI interviewer, before it counts",
];

export default function AuthPage() {
  const { isSignUp, loading, error, handleSubmit, toggleMode } = useAuth();

  return (
    <div className="flex min-h-screen w-full flex-col bg-white lg:flex-row overflow-hidden">
      {/* Product pitch */}
      <div className="hidden min-h-screen lg:flex lg:w-1/2 items-center justify-center bg-[var(--testimonial)] px-8 text-white">
        <div className="relative w-full max-w-[516px] border border-white/20 bg-white/10 p-8 backdrop-blur-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)] rounded-3xl xl:max-w-[480px] xl:p-[32px]">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-white/20 via-transparent to-transparent opacity-30" />

          <div className="flex flex-col gap-[32px] xl:gap-[28px]">
            <p className="text-body-large xl:text-base text-white/90">
              Stop scrolling through generic question lists and hoping for the
              best. Prepwise gives your practice structure, and AI-powered
              feedback that shows exactly where an answer missed the mark.
            </p>

            <ul className="flex flex-col gap-3">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-white/90">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>

            <span className="font-bold text-heading-sm">Prepwise</span>
          </div>
        </div>
      </div>

      {/* Form Section */}
      <div className="flex min-h-screen w-full items-center justify-center bg-white px-6 py-10 sm:px-8 lg:min-h-screen lg:w-1/2 lg:px-8 relative">
        <div className="w-full max-w-[420px] flex flex-col items-center justify-center xl:max-w-[448px]">
          <div className="w-full text-left">
            <h1 className="mb-2 text-[24px] font-bold leading-tight text-[var(--text-header-color)] sm:text-[28px] lg:text-[30px] xl:text-[32px]">
              Welcome to Prepwise
            </h1>
            <p className="max-w-[360px] text-sm leading-5 text-[var(--text-header-light-color)] sm:text-[15px]">
              {isSignUp
                ? "Enter details to create your account"
                : "Sign in to your account"}
            </p>
          </div>

          <div className="mt-6 w-full sm:mt-7">
            <AuthForm
              isSignUp={isSignUp}
              loading={loading}
              error={error}
              onSubmit={handleSubmit}
              onToggleMode={toggleMode}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
