const stats = [
  { value: "2,400", label: "Practice Sessions Completed" },
  { value: "70%", label: "Report Improved Confidence" },
  { value: "3 min", label: "Average Setup Time" },
];

export function Stats() {
  return (
    <section className="py-20 bg-[#0A0A0A] text-white">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 text-center">
          {stats.map((item, index) => (
            <div
              key={index}
              className={`flex flex-col items-center px-10 py-12 ${
                index !== stats.length - 1
                  ? "border-b md:border-b-0 md:border-r border-[#C6C6C6]"
                  : ""
              }`}
            >
              {/* Value */}
              <p className="text-[72px] leading-[72px] font-light text-[#C6C6C6] font-[family-name:var(--font-cormorant)] mb-2">
                {item.value}
              </p>

              {/* Label */}
              <p className="text-[11px] leading-[18px] tracking-[1px] uppercase text-[#C6C6C6] font-[family-name:var(--font-dm-mono)]">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
