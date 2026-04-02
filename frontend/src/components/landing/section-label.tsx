interface SectionLabelProps {
  text: string
}

export function SectionLabel({ text }: SectionLabelProps) {
  return (
    <div className="flex items-center gap-4 mb-10">
      <div className="w-8 h-px bg-gray-300" />
      <p className="text-xs uppercase tracking-widest text-[var(--text-body)] font-[family-name:var(--font-dm-mono)] font-light">
        {text}
      </p>
    </div>
  )
}
