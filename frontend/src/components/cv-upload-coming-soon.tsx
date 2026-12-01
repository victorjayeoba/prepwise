import { Upload } from "lucide-react";

export function ComingSoonBadge() {
  return (
    <span className="text-[10px] font-semibold uppercase tracking-wider bg-[var(--bg-muted)] text-[var(--text-body)] px-2 py-0.5 rounded-full">
      Coming soon
    </span>
  );
}

/** CV upload isn't wired to question selection yet: shown, but disabled. */
export function CvUploadComingSoon() {
  return (
    <div>
      <h2 className="text-lg font-bold text-[var(--text-heading)] flex items-center gap-2">
        Upload Your CV <ComingSoonBadge />
      </h2>
      <p className="text-[var(--text-body)] text-sm mt-1">
        Soon you&apos;ll be able to upload your CV to get questions based on your
        experience.
      </p>
      <div
        aria-disabled="true"
        className="mt-4 flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border py-10 px-6 opacity-50 cursor-not-allowed"
      >
        <Upload size={24} className="text-[var(--text-body)]" />
        <p className="text-sm text-[var(--text-body)]">CV upload is coming soon</p>
      </div>
    </div>
  );
}
