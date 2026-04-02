import { SectionLabel } from "./section-label";

const steps = [
  {
    number: "1",
    title: "Choose Your Mode",
    description:
      "Start with guided practice to learn the craft, or jump straight into a mock interview to test where you stand.",
  },
  {
    number: "2",
    title: "Answer Questions",
    description:
      "Respond to video or audio to realistic interview questions. Our AI listens, understands, and responds naturally.",
  },
  {
    number: "3",
    title: "Review Your Analysis",
    description:
      "Get a detailed breakdown of your performance — clarity, confidence, structure, filler words, and more.",
  },
];

export function HowItWorks() {
  return (
    <section className="py-20 bg-[#FAFAFA]">
      <div className="max-w-6xl mx-auto px-6">
        <SectionLabel text="How It Works" />
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-200">
          {steps.map((step) => (
            <div
              key={step.number}
              className="flex flex-col gap-4 py-8 first:pt-0 last:pb-0 md:py-0 md:px-10 md:first:pl-0 md:last:pr-0"
            >
              <span className="text-6xl font-[family-name:var(--font-cormorant)] italic text-gray-200">
                {step.number}
              </span>
              <h3 className="text-sm uppercase tracking-wider font-[family-name:var(--font-dm-mono)] font-light text-[var(--text-heading)]">
                {step.title}
              </h3>
              <p className="text-sm text-[var(--text-body)] font-[family-name:var(--font-dm-mono)] font-light leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
