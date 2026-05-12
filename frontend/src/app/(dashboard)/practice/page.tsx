"use client";

import { useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/bottomButtons/buttonContainer";
import { Upload, FileText, X, CircleCheckBig, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const categories = [
  {
    id: "technical",
    title: "Technical",
    description: "Coding & system design",
  },
  {
    id: "behavioural",
    title: "Behavioural",
    description: "Soft skills & experience",
  },
  {
    id: "product",
    title: "Product",
    description: "Product thinking and strategy",
  },
  {
    id: "introduction",
    title: "Introduction",
    description: "About yourself",
  },
  {
    id: "custom",
    title: "Custom",
    description: "Import questions from Job boards",
  },
];

const difficultyLevels = [
  {
    id: "beginner",
    title: "Beginner",
    description: "Entry-level questions for freshers and juniors",
  },
  {
    id: "intermediate",
    title: "Intermediate",
    description: "Mid-level questions for experienced professionals",
  },
  {
    id: "advanced",
    title: "Advanced",
    description: "Senior-level questions with deep technical depth",
  },
];

const guidelines = [
  "Audio-only format - speak your answers aloud",
  "AI helper provides real-time guidance and suggestions",
  "Practice at your own pace with helpful hints",
  "Receive instant feedback to your responses",
];

type Step = 1 | 2 | 3;

export default function PracticePage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(
    null,
  );
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleCategory = useCallback((id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  }, []);

  const handleFile = useCallback((file: File) => {
    setUploadedFile(file);
  }, []);

  const removeFile = useCallback(() => {
    setUploadedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const handleStartPractice = useCallback(async () => {
    setIsStarting(true);
    setStartError(null);
    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: selectedCategories.filter((c) => c !== "custom"),
          difficulty: selectedDifficulty,
          questionCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStartError(data.error || "Failed to start session");
        return;
      }
      router.push(`/practice/${data.sessionId}`);
    } catch {
      setStartError("Something went wrong. Please try again.");
    } finally {
      setIsStarting(false);
    }
  }, [selectedCategories, selectedDifficulty, questionCount, router]);

  const canContinue =
    step === 1
      ? selectedCategories.length > 0
      : step === 2
        ? selectedDifficulty !== null
        : true;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Scrollable content */}
      <div
        className={cn(
          "flex-1 overflow-y-auto p-5 md:p-10",
          step === 3 && "flex items-center justify-center",
        )}
      >
        <div
          className={cn(
            "w-full mx-auto flex flex-col gap-6 md:gap-8",
            step === 3 ? "max-w-2xl" : "max-w-[1120px]",
          )}
        >
          {/* Header */}
          {step !== 3 && (
            <div>
              <h1 className="text-4xl font-extrabold text-[var(--text-heading)]">
                Setup Your Practice Session
              </h1>
              <p className="text-[var(--text-body)] text-sm md:text-base mt-1">
                Customize your interview experience for better preparation
              </p>
              <hr className="mt-4 border-border" />
            </div>
          )}

          {/* Step 1: Question Category */}
          {step === 1 && (
            <div>
              <p className="text-sm font-semibold text-[var(--btn-primary)]">
                Step 1 of 3
              </p>

              <h2 className="text-lg font-bold text-[var(--text-heading)] mt-3">
                Question Category
              </h2>
              <p className="text-[var(--text-body)] text-sm mt-1">
                You can choose multiple categories
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                {categories.map((cat) => {
                  const isSelected = selectedCategories.includes(cat.id);

                  return (
                    <button
                      key={cat.id}
                      onClick={() => toggleCategory(cat.id)}
                      className={cn(
                        "relative flex flex-col p-4 rounded-lg border-2 text-left transition-colors",
                        isSelected
                          ? "border-[var(--btn-primary)] bg-[var(--btn-primary-light)]"
                          : "border-border hover:border-[var(--text-body)]",
                      )}
                    >
                      {isSelected && (
                        <CircleCheckBig
                          size={20}
                          className="absolute top-3 right-3 text-[var(--btn-primary)]"
                        />
                      )}
                      <p className="font-semibold text-sm text-[var(--text-heading)]">
                        {cat.title}
                      </p>
                      <p className="text-sm text-[var(--text-body)] mt-0.5">
                        {cat.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 2: Difficulty & CV Upload */}
          {step === 2 && (
            <>
              <div>
                <p className="text-sm font-semibold text-[var(--btn-primary)]">
                  Step 2 of 3
                </p>

                <h2 className="text-lg font-bold text-[var(--text-heading)] mt-3">
                  Difficulty Level <span className="text-red-500">*</span>
                </h2>
                <p className="text-[var(--text-body)] text-sm mt-1">
                  Select the difficulty that matches your experience
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                  {difficultyLevels.map((level) => {
                    const isSelected = selectedDifficulty === level.id;

                    return (
                      <button
                        key={level.id}
                        onClick={() => setSelectedDifficulty(level.id)}
                        className={cn(
                          "relative flex flex-col p-4 rounded-lg border-2 text-left transition-colors",
                          isSelected
                            ? "border-[var(--btn-primary)] bg-[var(--btn-primary-light)]"
                            : "border-border hover:border-[var(--text-body)]",
                        )}
                      >
                        {isSelected && (
                          <CircleCheckBig
                            size={20}
                            className="absolute top-3 right-3 text-[var(--btn-primary)]"
                          />
                        )}
                        <p className="font-semibold text-sm text-[var(--text-heading)]">
                          {level.title}
                        </p>
                        <p className="text-sm text-[var(--text-body)] mt-0.5">
                          {level.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Number of Questions */}
              <div>
                <h2 className="text-lg font-bold text-[var(--text-heading)]">
                  Number of Questions <span className="text-red-500">*</span>
                </h2>
                <p className="text-[var(--text-body)] text-sm mt-1">
                  Choose how many questions you want to practice (1-10)
                </p>

                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 mt-4">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((num) => {
                    const isSelected = questionCount === num;

                    return (
                      <button
                        key={num}
                        onClick={() => setQuestionCount(num)}
                        className={cn(
                          "relative flex items-center justify-center py-3 rounded-lg border-2 text-sm font-semibold transition-colors",
                          isSelected
                            ? "border-[var(--btn-primary)] bg-[var(--btn-primary-light)] text-[var(--btn-primary)]"
                            : "border-border hover:border-[var(--text-body)] text-[var(--text-heading)]",
                        )}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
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
                  Upload your CV to get more personalized practice questions
                  based on your experience.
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
                      <FileText
                        size={20}
                        className="text-[var(--btn-primary)]"
                      />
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
                      onClick={removeFile}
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
            </>
          )}

          {/* Step 3: Practice Mode */}
          {step === 3 && (
            <div>
              <p className="text-sm font-semibold text-[var(--btn-primary)]">
                Step 3 of 3
              </p>

              <h2 className="text-lg font-bold text-[var(--text-heading)] mt-3">
                Practice Mode
              </h2>
              <p className="text-[var(--text-body)] text-sm mt-1 max-w-md">
                You are about to start an audio-only practice session with AI
                Helper to guide you along the way.
              </p>

              <div className="mt-6 bg-[var(--bg-muted)] rounded-lg border border-border p-6">
                <h3 className="text-base font-bold text-[var(--text-heading)]">
                  Interview Guidelines
                </h3>
                <div className="flex flex-col gap-3 mt-4">
                  {guidelines.map((item) => (
                    <div key={item} className="flex items-center gap-3">
                      <CircleCheckBig
                        size={20}
                        className="text-[var(--btn-primary)] shrink-0"
                      />
                      <p className="text-sm text-[var(--text-body)]">{item}</p>
                    </div>
                  ))}
                </div>
              </div>

              {startError && (
                <p className="text-sm text-[var(--btn-danger)] mt-4">
                  {startError}
                </p>
              )}
            </div>
          )}

          <ActionBar
            canContinue={canContinue}
            isLoading={isStarting}
            onBack={() =>
              step === 1 ? router.back() : setStep((step - 1) as Step)
            }
            onContinue={() =>
              step === 3 ? handleStartPractice() : setStep((step + 1) as Step)
            }
            continueLabel={step === 3 ? "Start Practice" : "Continue"}
            backLabel="Go Back"
          />
        </div>
      </div>
    </div>
  );
}
