import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

interface ActionBarProps {
  canContinue: boolean;
  isLoading?: boolean;
  onBack: () => void;
  onContinue: () => void;
  continueLabel?: string;
  backLabel?: string;
}

export function ActionBar({
  canContinue,
  isLoading = false,
  onBack,
  onContinue,
  continueLabel = "Continue",
  backLabel = "Go Back",
}: ActionBarProps) {
  return (
    <div className="mt-8">
      {" "}
      {/* 32px margin-top */}
      <div className="w-full max-w-[1120px] mx-auto px-5 md:px-10 py-4 flex items-center justify-center gap-4">
        <Button
          variant="ghost"
          className="text-[var(--text-body)] px-6"
          onClick={onBack}
        >
          {backLabel}
        </Button>

        <Button
          disabled={!canContinue || isLoading}
          onClick={onContinue}
          className={cn(
            "text-white px-6 transition-colors",
            canContinue && !isLoading
              ? "bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90"
              : "bg-[var(--btn-primary)] cursor-not-allowed opacity-50",
          )}
        >
          {isLoading ? (
            <>
              <Loader2 size={16} className="animate-spin mr-2" />
              Loading...
            </>
          ) : (
            continueLabel
          )}
        </Button>
      </div>
    </div>
  );
}
