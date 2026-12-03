/**
 * Utilitas pemformatan & parsing nominal uang yang aman terhadap locale.
 * Mencegah bug pemisah ribuan (mis. "150.000" terbaca 150).
 */

export function formatCurrency(
  amount: number,
  currency = "IDR",
  locale = "id-ID"
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "IDR" ? 0 : 2,
  }).format(safeAmount);
}

/**
 * Mengubah input string angka bersih (mis. "150000.50" atau "150000")
 * menjadi string tampilan berformat ribuan untuk input terkontrol.
 */
export function formatNumericDisplay(
  rawValue: string,
  locale = "id-ID"
): string {
  if (!rawValue) return "";
  const [intPart, decPart] = rawValue.split(".");
  const formattedInt = intPart
    ? new Intl.NumberFormat(locale).format(BigInt(intPart))
    : "";
  if (decPart !== undefined) {
    const decimalSep = locale.startsWith("id") ? "," : ".";
    return `${formattedInt}${decimalSep}${decPart}`;
  }
  return formattedInt;
}

/**
 * Membersihkan input mentah dari user menjadi string angka kanonik ("150000.50")
 * yang aman dikirim ke server.
 */
export function sanitizeMoneyInput(
  input: string,
  allowDecimals = true
): string {
  const stripped = input.replace(/[^\d.,]/g, "");
  if (!stripped) return "";

  if (!allowDecimals) {
    return stripped.replace(/[.,]/g, "");
  }

  // Untuk locale id-ID: koma adalah desimal, titik adalah pemisah ribuan
  const lastComma = stripped.lastIndexOf(",");
  if (lastComma !== -1) {
    const intPart = stripped.slice(0, lastComma).replace(/[.,]/g, "");
    const decPart = stripped
      .slice(lastComma + 1)
      .replace(/[.,]/g, "")
      .slice(0, 2);
    return decPart ? `${intPart || "0"}.${decPart}` : `${intPart || "0"}.`;
  }

  // Jika hanya ada titik, anggap pemisah ribuan kecuali pola jelas desimal 1-2 digit di akhir
  const parts = stripped.split(".");
  if (parts.length === 2 && parts[1].length <= 2) {
    return `${parts[0] || "0"}.${parts[1]}`;
  }
  return stripped.replace(/\./g, "");
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
