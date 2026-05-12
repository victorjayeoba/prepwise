"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Upload,
  Video,
  Phone,
  Monitor,
  FileText,
  X,
  CircleCheckBig,
} from "lucide-react";
import { cn } from "@/lib/utils";

const interviewTypes = [
  {
    id: "video",
    icon: Video,
    title: "Video Interview",
    description: "Full video call simulation with camera and microphone",
  },
  {
    id: "phone",
    icon: Phone,
    title: "Phone Call",
    description: "Audio-only interview simulation",
  },
  {
    id: "one-way",
    icon: Monitor,
    title: "One-Way Interview",
    description: "Record your answers to pre-recorded questions.",
  },
];

const guidelines = [
  "You'll be asked 5 questions",
  "Each question has a time limit (2-3 minutes)",
  "No AI coaching or hints will be provided",
  "Answer as you would in a real interview",
];

export default function MockInterviewPage() {
  const router = useRouter();
  const [step, setStep] = useState<"setup" | "guidelines">("setup");
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canContinue = selectedType !== null;

  function handleFile(file: File) {
    setUploadedFile(file);
  }

  async function handleStartInterview() {
    setIsStarting(true)
    setStartError(null)
    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: ["technical", "behavioural", "product", "introduction"],
          difficulty: "intermediate",
          questionCount: 5,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setStartError(data.error || "Failed to start session")
        return
      }
      router.push(`/mock-interview/${data.sessionId}`)
    } catch {
      setStartError("Something went wrong. Please try again.")
    } finally {
      setIsStarting(false)
    }
  }

  if (step === "guidelines") {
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

          <div className="flex items-center gap-3 mt-8">
            <Button
              variant="ghost"
              className="text-[var(--text-body)]"
              onClick={() => setStep("setup")}
            >
              Cancel
            </Button>

            <Button
              className="bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90 text-white"
              disabled={isStarting}
              onClick={handleStartInterview}
            >
              {isStarting ? "Starting..." : "Start Interview"}
            </Button>
            {startError && (
              <p className="text-sm text-[var(--btn-danger)] mt-2">{startError}</p>
            )}
          </div>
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

          {/* Upload CV */}
          <div>
            <h2 className="text-lg font-bold text-[var(--text-heading)]">
              Upload Your CV{" "}
              <span className="text-[var(--text-body)] text-sm font-normal">
                (Optional)
              </span>
            </h2>
            <p className="text-[var(--text-body)] text-sm mt-1">
              Upload your CV to get more personalized interview questions based
              on your experience.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />

            {uploadedFile ? (
              <div className="mt-4 flex items-center gap-3 rounded-lg border border-border p-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--bg-muted)] flex items-center justify-center shrink-0">
                  <FileText size={20} className="text-[var(--btn-primary)]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[var(--text-heading)] truncate">
                    {uploadedFile.name}
                  </p>
                  <p className="text-xs text-[var(--text-body)]">
                    {(uploadedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
                <button
                  onClick={() => {
                    setUploadedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="p-1 rounded hover:bg-[var(--bg-muted)] text-[var(--text-body)] transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFile(file);
                }}
                className={cn(
                  "mt-4 flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed py-10 px-6 cursor-pointer transition-colors",
                  dragActive
                    ? "border-[var(--btn-primary)] bg-[var(--btn-primary-light)]"
                    : "border-border hover:border-[var(--btn-primary)]",
                )}
              >
                <Upload size={24} className="text-[var(--text-body)]" />
                <p className="text-sm text-[var(--text-body)]">
                  <span className="text-[var(--btn-primary)] font-medium">
                    Click to upload
                  </span>{" "}
                  or drag and drop
                </p>
              </div>
            )}
          </div>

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
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-lg border-2 text-left transition-colors",
                      isSelected
                        ? "border-[var(--btn-primary)] bg-[var(--btn-primary-light)]"
                        : "border-border hover:border-[var(--text-body)]",
                    )}
                  >
                    <div className="w-10 h-10 rounded-lg bg-[var(--bg-muted)] flex items-center justify-center shrink-0">
                      <Icon size={20} className="text-[var(--text-heading)]" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[var(--text-heading)]">
                        {type.title}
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

        {/* Spaced action bar */}

        <div className="mt-8">
          {" "}
          {/* 32px margin-top */}
          <div className="w-full max-w-[1120px] mx-auto px-5 md:px-10 py-4 flex items-center justify-center gap-4">
            <Button
              variant="ghost"
              className="text-[var(--text-body)] px-6"
              onClick={() => router.back()}
            >
              Cancel
            </Button>

            <Button
              disabled={!canContinue}
              onClick={() => setStep("guidelines")}
              className={cn(
                "text-white px-6 transition-colors",
                canContinue
                  ? "bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90"
                  : "bg-[var(--btn-primary)] cursor-not-allowed opacity-50",
              )}
            >
              Continue
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
