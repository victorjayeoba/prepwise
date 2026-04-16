"use client";

import Image from "next/image";
import avatar from "../../../public/images/default.jpg";
import AuthForm from "@/components/form/Signupform.Component";
import { useAuth } from "@/hooks/useAuth";

export default function AuthPage() {
  const {
    isSignUp,
    loading,
    error,
    handleSubmit,
    toggleMode,
    handleProviderClick,
  } = useAuth();

  return (
    <div className="flex min-h-screen w-full flex-col bg-white lg:flex-row overflow-hidden">
      {/* Testimonial Section */}
      <div className="hidden min-h-screen lg:flex lg:w-1/2 items-center justify-center bg-[var(--testimonial)] px-8 text-white">
        <div className="relative w-full max-w-[516px] border border-white/20 bg-white/10 p-8 backdrop-blur-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)] rounded-3xl xl:max-w-[480px] xl:p-[32px]">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-white/20 via-transparent to-transparent opacity-30" />

          <div className="flex flex-col gap-[42px] xl:gap-[36px]">
            <p className="text-body-large xl:text-base text-white/90">
              I used to just scroll through generic question lists and hope for
              the best. Prepwise changed that by giving me actual structure. The
              AI-powered feedback pointed out exactly when my answers missed the
              mark, helping me land a Senior Dev role.
            </p>

            <div className="flex items-center gap-[16px] xl:gap-[14px]">
              <div className="w-[60px] h-[60px] rounded-full overflow-hidden border border-white/30">
                <Image
                  src={avatar}
                  alt="Sarah Igbinosa"
                  className="rounded-full"
                />
              </div>

              <div className="flex flex-col">
                <span className="font-bold text-heading-sm">
                  Sarah Igbinosa
                </span>
                <span className="text-body-large">
                  Senior Software Engineer
                </span>
              </div>
            </div>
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
              onProviderClick={handleProviderClick}
            />
          </div>

          <div className="mt-5 w-full max-w-[400px]">
            <p className="text-center text-[11px] leading-4 text-[var(--text-header-light-color)] sm:text-xs">
              By creating an account you agree with our Terms of Service and our
              Privacy Policy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
