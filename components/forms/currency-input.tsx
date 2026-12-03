"use client";

import { useState } from "react";
import { formatNumericDisplay, sanitizeMoneyInput } from "@/lib/money";

export function CurrencyInput({
  id,
  name,
  defaultValue = "",
  required = false,
  placeholder = "0",
  currency = "IDR",
  locale = "id-ID",
}: {
  id: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  currency?: string;
  locale?: string;
}) {
  const [rawValue, setRawValue] = useState(defaultValue);
  const allowDecimals = currency !== "IDR";

  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs font-bold text-[#525252]">
        {currency}
      </span>
      <input type="hidden" name={name} value={rawValue} />
      <input
        id={id}
        type="text"
        inputMode={allowDecimals ? "decimal" : "numeric"}
        required={required}
        placeholder={placeholder}
        value={formatNumericDisplay(rawValue, locale)}
        onChange={(e) => {
          setRawValue(sanitizeMoneyInput(e.target.value, allowDecimals));
        }}
        className="neo-input font-money pl-12 text-sm font-bold"
      />
    </div>
  );
}
