import type { ReactNode } from "react";

export function NeoCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`neo-card p-5 ${className}`}>{children}</div>;
}

export function NeoBadge({
  children,
  variant = "neutral",
  className = "",
}: {
  children: ReactNode;
  variant?: "neutral" | "primary" | "income" | "expense" | "info" | "warning";
  className?: string;
}) {
  const colors: Record<typeof variant, string> = {
    neutral: "bg-[#FAF9F6] text-[#121212]",
    primary: "bg-[#FFDE59] text-[#121212]",
    income: "bg-[#4ADE80] text-[#121212]",
    expense: "bg-[#FF6B6B] text-[#121212]",
    info: "bg-[#60A5FA] text-[#121212]",
    warning: "bg-[#FB923C] text-[#121212]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 border-[#121212] px-2.5 py-0.5 text-xs font-bold ${colors[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
