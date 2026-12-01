import { SectionLabel } from "./section-label";

const testimonials = [
  {
    quote:
      "I did three mock sessions the night before. Walked in calm. Got the offer the next day.",
    name: "Alex M.",
    role: "UX Designer, hired at a major company",
  },
  {
    quote:
      "The analysis after each session is brutal — in the best way. I didn't realize how many filler words I was using.",
    name: "Sara B.",
    role: "Product Manager, now at a Series B startup",
  },
  {
    quote:
      "Finally something that gives real feedback. Not just 'great answer' but actually tells you what was missing.",
    name: "David C.",
    role: "Software Engineer, relocated and hired in a new role",
  },
];

export function Testimonials() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-6xl mx-auto px-6">
        <SectionLabel text="What People Say" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          {testimonials.map((item, index) => (
            <div
              key={index}
              className="flex flex-col px-10 py-12"
            >
              {/* Divider */}
              <div className="pb-6">
                <div className="h-0 w-full border-t border-[#888888]" />
              </div>

              {/* Quote */}
              <p className="pb-6 text-[22px] leading-[33px] font-normal italic text-[#0A0A0A] font-[family-name:var(--font-cormorant)]">
                {`"${item.quote}"`}
              </p>

              {/* Author */}
              <p className="text-[11px] font-light uppercase leading-[18px] text-[#888888] font-[family-name:var(--font-dm-mono)]">
                {item.name} - {item.role}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
