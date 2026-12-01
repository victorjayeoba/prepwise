"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Video, Phone, Monitor, CircleCheckBig } from "lucide-react";
import { ActionBar } from "@/components/ActionBar";
import { ComingSoonBadge, CvUploadComingSoon } from "@/components/cv-upload-coming-soon";
import { isSpeechRecognitionSupported } from "@/hooks/useSpeechRecognition";
import { readError } from "@/lib/client/api";
import { cn } from "@/lib/utils";

// Only the video format exists today; the others are shown as upcoming.
const interviewTypes = [
  {
    id: "video",
    icon: Video,
    title: "Video Interview",
    description: "Full video call simulation with camera and microphone",
    comingSoon: false,
  },
  {
    id: "phone",
    icon: Phone,
    title: "Phone Call",
    description: "Audio-only interview simulation",
    comingSoon: true,
  },
  {
    id: "one-way",
    icon: Monitor,
    title: "One-Way Interview",
    description: "Record your answers to pre-recorded questions.",
    comingSoon: true,
  },
];

const guidelines = [
  "You'll be asked 5 questions, a mix of technical, behavioural, product and introduction",
  "Linda moves on after 5 seconds of silence once you've answered — or press Submit",
  "If you don't say anything for 10 seconds, she moves to the next question",
  "No AI coaching or hints will be provided",
  "Answer as you would in a real interview",
];

export default function MockInterviewPage() {
  const router = useRouter();
  const [step, setStep] = useState<"setup" | "guidelines">("setup");
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function handleStartInterview() {
    setIsStarting(true);
    setStartError(null);
    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: ["technical", "behavioural", "product", "introduction"],
          difficulty: "intermediate",
          questionCount: 5,
        }),
      });
      if (!res.ok) {
        setStartError(await readError(res, "Failed to start session"));
        return;
      }
      const data = await res.json();
      router.push(`/mock-interview/${data.sessionId}`);
    } catch {
      setStartError("Something went wrong. Please try again.");
    } finally {
      setIsStarting(false);
    }
  }

  if (step === "guidelines") {
    // Only rendered after a click, so reading `window` here can't cause a hydration mismatch.
    const speechSupported = isSpeechRecognitionSupported();

    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--bg-muted)] p-5 md:p-10">
        <div className="flex flex-col items-center text-center w-full max-w-[600px]">
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-heading)]">
            Mock Interview
          </h1>

          <p className="text-[var(--text-body)] text-sm md:text-base mt-2 max-w-xl">
            You are about to start a mock interview simulation. This will be a
            distraction free experience with no AI assistance.
          </p>

          <div className="mt-8 w-full bg-[hsl(var(--card))] rounded-lg border border-border p-6 text-left">
            <h2 className="text-base font-bold text-[var(--text-heading)]">
              Interview Guidelines
            </h2>

            <div className="flex flex-col gap-3 mt-4">
              {guidelines.map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <CircleCheckBig
                    size={20}
                    className="text-[var(--text-body)] shrink-0"
                  />
                  <p className="text-sm text-[var(--text-body)]">{item}</p>
                </div>
              ))}
            </div>
          </div>

          {!speechSupported && (
            <p role="alert" className="text-sm text-[var(--btn-danger)] mt-6">
              Mock interviews listen to your spoken answers, and this browser
              doesn&apos;t support speech recognition. Use Chrome or Edge — or try
              Practice mode, where you can type your answers.
            </p>
          )}
          {startError && (
            <p role="alert" className="text-sm text-[var(--btn-danger)] mt-6">{startError}</p>
          )}

          <ActionBar
            canContinue={speechSupported}
            isLoading={isStarting}
            onBack={() => setStep("setup")}
            onContinue={handleStartInterview}
            continueLabel="Start Interview"
            backLabel="Cancel"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-5 md:p-10">
        <div className="w-full max-w-[1120px] mx-auto flex flex-col gap-6 md:gap-8">
          {/* Header */}
          <div>
            <h1 className="text-4xl font-extrabold text-[var(--text-heading)]">
              Setup Your Mock Interview
            </h1>
            <p className="text-[var(--text-body)] text-sm md:text-base mt-1">
              Customize your interview experience for better preparation
            </p>
            <hr className="mt-4 border-border" />
          </div>

          <CvUploadComingSoon />

          {/* Select Interview Type */}
          <div>
            <h2 className="text-lg font-bold text-[var(--text-heading)]">
              Select Interview Type <span className="text-red-500">*</span>
            </h2>
            <p className="text-[var(--text-body)] text-sm mt-1">
              Choose the format that matches your target interview style
            </p>

            <div className="flex flex-col gap-3 mt-4">
              {interviewTypes.map((type) => {
                const Icon = type.icon;
                const isSelected = selectedType === type.id;

                return (
                  <button
                    key={type.id}
                    onClick={() => setSelectedType(type.id)}
                    disabled={type.comingSoon}
                    aria-pressed={isSelected}
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-lg border-2 text-left transition-colors",
                      type.comingSoon
                        ? "border-border opacity-50 cursor-not-allowed"
                        : isSelected
                          ? "border-[var(--btn-primary)] bg-[var(--btn-primary-light)]"
                          : "border-border hover:border-[var(--text-body)]",
                    )}
                  >
                    <div className="w-10 h-10 rounded-lg bg-[var(--bg-muted)] flex items-center justify-center shrink-0">
                      <Icon size={20} className="text-[var(--text-heading)]" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[var(--text-heading)] flex items-center gap-2">
                        {type.title}
                        {type.comingSoon && <ComingSoonBadge />}
                      </p>
                      <p className="text-sm text-[var(--text-body)]">
                        {type.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <ActionBar
          canContinue={selectedType !== null}
          onBack={() => router.back()}
          onContinue={() => setStep("guidelines")}
          backLabel="Cancel"
        />
      </div>
    </div>
  );
}
