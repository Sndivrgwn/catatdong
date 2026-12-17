import { formatCurrency } from "@/lib/money";

export type InfographicFormat = "story" | "feed" | "poster";
export type InfographicTheme = "classic" | "mint" | "sky";

export type InfographicCategoryRow = {
  id: string;
  name: string;
  color: string;
  total: number;
  pct: number;
};

export type InfographicBarPoint = {
  key: string;
  label: string;
  income: number;
  expense: number;
};

export type InfographicStatsData = {
  workspaceName: string;
  periodLabel: string;
  prevPeriodLabel: string;
  view: "monthly" | "yearly";
  currency: string;
  locale: string;
  currentIncome: number;
  currentExpense: number;
  currentNet: number;
  prevIncome: number;
  prevExpense: number;
  prevNet: number;
  savingsRate: number;
  incomeDelta: string | null;
  expenseDelta: string | null;
  netDelta: string | null;
  chartTitle: string;
  chartBuckets: InfographicBarPoint[];
  expenseRows: InfographicCategoryRow[];
  incomeRows: InfographicCategoryRow[];
};

export type InfographicRenderOptions = {
  format: InfographicFormat;
  theme: InfographicTheme;
  hideAmounts: boolean;
};

const FORMAT_DIMENSIONS: Record<
  InfographicFormat,
  { width: number; height: number; label: string; ratio: string }
> = {
  story: { width: 1080, height: 1920, label: "Story (9:16)", ratio: "1080×1920" },
  feed: { width: 1080, height: 1350, label: "Feed (4:5)", ratio: "1080×1350" },
  poster: {
    width: 1600,
    height: 1000,
    label: "Poster (16:10)",
    ratio: "1600×1000",
  },
};

const THEME_PALETTES: Record<
  InfographicTheme,
  { canvas: string; accent: string; dot: string; label: string }
> = {
  classic: {
    canvas: "#FAF9F6",
    accent: "#FFDE59",
    dot: "rgba(18,18,18,0.08)",
    label: "Kuning Klasik",
  },
  mint: {
    canvas: "#F2FBF5",
    accent: "#4ADE80",
    dot: "rgba(18,18,18,0.07)",
    label: "Hijau Mint",
  },
  sky: {
    canvas: "#F2F7FF",
    accent: "#60A5FA",
    dot: "rgba(18,18,18,0.07)",
    label: "Biru Langit",
  },
};

export { FORMAT_DIMENSIONS, THEME_PALETTES };

const INK = "#121212";
const MUTED = "#525252";
const WHITE = "#FFFFFF";
const GREEN = "#4ADE80";
const CORAL = "#FF6B6B";
const YELLOW = "#FFDE59";
const ORANGE = "#FB923C";

const FONT_SANS =
  '"Space Grotesk", "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const FONT_MONO =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawNeoCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    bg?: string;
    radius?: number;
    shadow?: number;
    border?: number;
  } = {}
) {
  const bg = opts.bg ?? WHITE;
  const radius = opts.radius ?? 14;
  const shadow = opts.shadow ?? 7;
  const border = opts.border ?? 3;

  // Hard offset shadow
  if (shadow > 0) {
    roundRectPath(ctx, x + shadow, y + shadow, w, h, radius);
    ctx.fillStyle = INK;
    ctx.fill();
  }

  // Card body
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = border;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  opts: { bg?: string; fg?: string; fontSize?: number; padX?: number; height?: number } = {}
): number {
  const fontSize = opts.fontSize ?? 20;
  const padX = opts.padX ?? 16;
  const height = opts.height ?? 38;
  ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
  const textW = ctx.measureText(text).width;
  const w = textW + padX * 2;

  roundRectPath(ctx, x, y, w, height, height / 2);
  ctx.fillStyle = opts.bg ?? WHITE;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.fillStyle = opts.fg ?? INK;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(text, x + padX, y + height / 2 + 1);
  return w;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

function formatMoneySafe(
  amount: number,
  currency: string,
  locale: string,
  hideAmounts: boolean,
  prefix = ""
): string {
  if (hideAmounts) {
    return `${prefix}${currency === "IDR" ? "Rp" : currency} •••••`;
  }
  return `${prefix}${formatCurrency(amount, currency, locale)}`;
}

function getHealthVerdict(
  income: number,
  expense: number,
  savingsRate: number
): { label: string; bg: string } {
  if (income === 0 && expense === 0) {
    return { label: "Belum Ada Data", bg: WHITE };
  }
  if (savingsRate >= 30) {
    return { label: "★ Keuangan Super Sehat", bg: GREEN };
  }
  if (savingsRate >= 20) {
    return { label: "✓ Target Tabungan Tercapai", bg: GREEN };
  }
  if (savingsRate >= 0) {
    return { label: "↗ Surplus · Tingkatkan Tabungan", bg: YELLOW };
  }
  return { label: "! Pengeluaran Melebihi Pemasukan", bg: ORANGE };
}

function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dotColor: string
) {
  ctx.fillStyle = dotColor;
  const step = 32;
  for (let y = 16; y < height; y += step) {
    for (let x = 16; x < width; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBarChart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  data: InfographicBarPoint[],
  title: string
) {
  drawNeoCard(ctx, x, y, w, h, { bg: WHITE, radius: 16, shadow: 7 });

  const padX = 28;
  const padTop = 26;
  const padBottom = 38;

  // Title + Legend
  ctx.font = `800 20px ${FONT_SANS}`;
  ctx.fillStyle = INK;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(truncateText(ctx, title.toUpperCase(), w - 260), x + padX, y + padTop);

  // Legend
  const legendY = y + padTop + 2;
  const legendRight = x + w - padX;
  ctx.font = `700 17px ${FONT_SANS}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";

  ctx.fillStyle = INK;
  ctx.fillText("Keluar", legendRight, legendY + 10);
  const expTextW = ctx.measureText("Keluar").width;
  ctx.fillStyle = CORAL;
  ctx.fillRect(legendRight - expTextW - 24, legendY + 2, 16, 16);
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.strokeRect(legendRight - expTextW - 24, legendY + 2, 16, 16);

  const incRight = legendRight - expTextW - 42;
  ctx.fillStyle = INK;
  ctx.fillText("Masuk", incRight, legendY + 10);
  const incTextW = ctx.measureText("Masuk").width;
  ctx.fillStyle = GREEN;
  ctx.fillRect(incRight - incTextW - 24, legendY + 2, 16, 16);
  ctx.strokeRect(incRight - incTextW - 24, legendY + 2, 16, 16);

  // Plot area
  const plotX = x + padX;
  const plotY = y + padTop + 44;
  const plotW = w - padX * 2;
  const plotH = h - padTop - 44 - padBottom;

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.income, d.expense))
  );

  // Horizontal dashed gridlines
  ctx.save();
  ctx.strokeStyle = "rgba(18,18,18,0.14)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  for (let i = 0; i <= 3; i += 1) {
    const gy = plotY + (plotH * i) / 3;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Baseline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(plotX, plotY + plotH);
  ctx.lineTo(plotX + plotW, plotY + plotH);
  ctx.stroke();

  if (data.length === 0) return;

  const groupW = plotW / data.length;
  const barGap = Math.max(4, Math.min(8, groupW * 0.08));
  const barW = Math.max(8, Math.min(34, (groupW * 0.68 - barGap) / 2));

  data.forEach((point, idx) => {
    const centerX = plotX + groupW * idx + groupW / 2;
    const incH = point.income > 0 ? Math.max(6, (point.income / maxVal) * (plotH - 8)) : 0;
    const expH = point.expense > 0 ? Math.max(6, (point.expense / maxVal) * (plotH - 8)) : 0;

    // Income bar
    if (incH > 0) {
      const bx = centerX - barW - barGap / 2;
      const by = plotY + plotH - incH;
      roundRectPath(ctx, bx, by, barW, incH, 4);
      ctx.fillStyle = GREEN;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    // Expense bar
    if (expH > 0) {
      const bx = centerX + barGap / 2;
      const by = plotY + plotH - expH;
      roundRectPath(ctx, bx, by, barW, expH, 4);
      ctx.fillStyle = CORAL;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    // X-axis label
    ctx.font = `700 ${data.length > 8 ? 14 : 17}px ${FONT_SANS}`;
    ctx.fillStyle = MUTED;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(point.label, centerX, plotY + plotH + 10);
  });
}

function drawCategoryCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    title: string;
    rows: InfographicCategoryRow[];
    maxRows: number;
    badgeBg: string;
    currency: string;
    locale: string;
    hideAmounts: boolean;
    emptyText: string;
  }
) {
  drawNeoCard(ctx, x, y, w, h, { bg: WHITE, radius: 16, shadow: 7 });

  const padX = 28;
  const padY = 24;

  ctx.font = `800 20px ${FONT_SANS}`;
  ctx.fillStyle = INK;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(opts.title.toUpperCase(), x + padX, y + padY);

  // Count badge on right
  const countStr = `${opts.rows.length}`;
  ctx.font = `800 17px ${FONT_MONO}`;
  const badgeW = Math.max(36, ctx.measureText(countStr).width + 20);
  roundRectPath(ctx, x + w - padX - badgeW, y + padY - 4, badgeW, 30, 8);
  ctx.fillStyle = opts.badgeBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(countStr, x + w - padX - badgeW / 2, y + padY + 11);

  const visible = opts.rows.slice(0, opts.maxRows);
  const startY = y + padY + 46;

  if (visible.length === 0) {
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillStyle = MUTED;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.emptyText, x + w / 2, startY + (h - 90) / 2);
    return;
  }

  const availH = h - (startY - y) - 22;
  const rowStep = Math.min(72, Math.floor(availH / Math.max(1, visible.length)));

  visible.forEach((row, idx) => {
    const ry = startY + idx * rowStep;
    const innerW = w - padX * 2;

    // Color dot + Category name
    ctx.beginPath();
    ctx.arc(x + padX + 8, ry + 11, 7, 0, Math.PI * 2);
    ctx.fillStyle = row.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    const valueText = `${formatMoneySafe(
      row.total,
      opts.currency,
      opts.locale,
      opts.hideAmounts
    )} (${Math.round(row.pct)}%)`;

    ctx.font = `700 18px ${FONT_MONO}`;
    const valW = ctx.measureText(valueText).width;

    ctx.font = `700 19px ${FONT_SANS}`;
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const nameMaxW = Math.max(80, innerW - valW - 36);
    ctx.fillText(truncateText(ctx, row.name, nameMaxW), x + padX + 24, ry + 1);

    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillStyle = INK;
    ctx.textAlign = "right";
    ctx.fillText(valueText, x + w - padX, ry + 2);

    // Neo progress bar
    const barY = ry + 30;
    const barH = 18;
    roundRectPath(ctx, x + padX, barY, innerW, barH, 4);
    ctx.fillStyle = "#FAF9F6";
    ctx.fill();

    const fillW = Math.max(
      10,
      Math.min(innerW, Math.round((innerW * row.pct) / 100))
    );
    ctx.save();
    roundRectPath(ctx, x + padX, barY, innerW, barH, 4);
    ctx.clip();
    ctx.fillStyle = row.color;
    ctx.fillRect(x + padX, barY, fillW, barH);
    if (fillW < innerW) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + padX + fillW, barY);
      ctx.lineTo(x + padX + fillW, barY + barH);
      ctx.stroke();
    }
    ctx.restore();

    roundRectPath(ctx, x + padX, barY, innerW, barH, 4);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  });
}

function drawKpiCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    label: string;
    value: string;
    subtext: string;
    bg: string;
    badge?: string | null;
    valueSize?: number;
  }
) {
  drawNeoCard(ctx, x, y, w, h, { bg: opts.bg, radius: 16, shadow: 7 });

  const padX = 24;
  const padY = 22;

  ctx.font = `800 17px ${FONT_SANS}`;
  ctx.fillStyle = opts.bg === WHITE ? MUTED : INK;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(opts.label.toUpperCase(), x + padX, y + padY);

  if (opts.badge) {
    ctx.font = `800 15px ${FONT_MONO}`;
    const bw = ctx.measureText(opts.badge).width + 18;
    roundRectPath(ctx, x + w - padX - bw, y + padY - 4, bw, 28, 14);
    ctx.fillStyle = WHITE;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.badge, x + w - padX - bw / 2, y + padY + 10);
  }

  // Auto-fit monospace value
  let fontSize = opts.valueSize ?? 36;
  const maxValW = w - padX * 2;
  ctx.font = `800 ${fontSize}px ${FONT_MONO}`;
  while (fontSize > 20 && ctx.measureText(opts.value).width > maxValW) {
    fontSize -= 2;
    ctx.font = `800 ${fontSize}px ${FONT_MONO}`;
  }

  ctx.fillStyle = INK;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(opts.value, x + padX, y + h * 0.56);

  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.fillStyle = opts.bg === WHITE ? MUTED : "rgba(18,18,18,0.75)";
  ctx.textBaseline = "bottom";
  ctx.fillText(truncateText(ctx, opts.subtext, maxValW), x + padX, y + h - 18);
}

export function renderInfographicToCanvas(
  canvas: HTMLCanvasElement,
  stats: InfographicStatsData,
  options: InfographicRenderOptions
): void {
  const { width, height } = FORMAT_DIMENSIONS[options.format];
  const palette = THEME_PALETTES[options.theme];
  const dpr = 2;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(dpr, dpr);

  // 1. Canvas background + subtle Neo-brutalism dot grid
  ctx.fillStyle = palette.canvas;
  ctx.fillRect(0, 0, width, height);
  drawDotGrid(ctx, width, height, palette.dot);

  // Outer decorative frame border
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  const margin = 52;
  const contentW = width - margin * 2;
  const verdict = getHealthVerdict(
    stats.currentIncome,
    stats.currentExpense,
    stats.savingsRate
  );

  // 2. Header Banner
  const headerH = options.format === "poster" ? 112 : 132;
  drawNeoCard(ctx, margin, margin, contentW, headerH, {
    bg: palette.accent,
    radius: 18,
    shadow: 8,
  });

  // Brand mark "C"
  const logoSize = 62;
  const logoX = margin + 26;
  const logoY = margin + (headerH - logoSize) / 2;
  drawNeoCard(ctx, logoX, logoY, logoSize, logoSize, {
    bg: WHITE,
    radius: 12,
    shadow: 4,
    border: 3,
  });
  ctx.font = `900 36px ${FONT_SANS}`;
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("C", logoX + logoSize / 2, logoY + logoSize / 2 + 2);

  // Title & subtitle
  const titleX = logoX + logoSize + 22;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `900 ${options.format === "poster" ? 32 : 34}px ${FONT_SANS}`;
  ctx.fillStyle = INK;
  ctx.fillText("LAPORAN KEUANGAN", titleX, margin + (options.format === "poster" ? 20 : 24));

  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillStyle = "rgba(18,18,18,0.8)";
  ctx.fillText(
    truncateText(
      ctx,
      `${stats.workspaceName} · ${stats.periodLabel}`,
      contentW - 420
    ),
    titleX,
    margin + (options.format === "poster" ? 64 : 70)
  );

  // Right side: Period & Health verdict pill
  const pillText = verdict.label;
  ctx.font = `800 18px ${FONT_SANS}`;
  const pillW = ctx.measureText(pillText).width + 32;
  drawPill(
    ctx,
    margin + contentW - pillW - 24,
    margin + (headerH - 42) / 2,
    pillText,
    { bg: verdict.bg, fontSize: 18, height: 42, padX: 16 }
  );

  const gap = 24;
  const cursorY = margin + headerH + gap;

  const incomeStr = formatMoneySafe(
    stats.currentIncome,
    stats.currency,
    stats.locale,
    options.hideAmounts,
    "+"
  );
  const expenseStr = formatMoneySafe(
    stats.currentExpense,
    stats.currency,
    stats.locale,
    options.hideAmounts,
    "-"
  );
  const netStr = formatMoneySafe(
    stats.currentNet,
    stats.currency,
    stats.locale,
    options.hideAmounts,
    stats.currentNet >= 0 ? "+" : ""
  );

  const prevIncomeSub = `vs ${stats.prevPeriodLabel}: ${formatMoneySafe(
    stats.prevIncome,
    stats.currency,
    stats.locale,
    options.hideAmounts
  )}`;
  const prevExpenseSub = `vs ${stats.prevPeriodLabel}: ${formatMoneySafe(
    stats.prevExpense,
    stats.currency,
    stats.locale,
    options.hideAmounts
  )}`;
  const prevNetSub = `vs ${stats.prevPeriodLabel}: ${formatMoneySafe(
    stats.prevNet,
    stats.currency,
    stats.locale,
    options.hideAmounts
  )}`;

  if (options.format === "poster") {
    // 1600x1000 Landscape Layout
    const kpiH = 148;
    const kpiW = (contentW - gap * 3) / 4;

    drawKpiCard(ctx, margin, cursorY, kpiW, kpiH, {
      label: "Pemasukan",
      value: incomeStr,
      subtext: prevIncomeSub,
      bg: GREEN,
      badge: stats.incomeDelta,
      valueSize: 30,
    });
    drawKpiCard(ctx, margin + (kpiW + gap), cursorY, kpiW, kpiH, {
      label: "Pengeluaran",
      value: expenseStr,
      subtext: prevExpenseSub,
      bg: CORAL,
      badge: stats.expenseDelta,
      valueSize: 30,
    });
    drawKpiCard(ctx, margin + (kpiW + gap) * 2, cursorY, kpiW, kpiH, {
      label: "Arus Kas Bersih",
      value: netStr,
      subtext: prevNetSub,
      bg: stats.currentNet >= 0 ? YELLOW : ORANGE,
      badge: stats.netDelta,
      valueSize: 30,
    });
    drawKpiCard(ctx, margin + (kpiW + gap) * 3, cursorY, kpiW, kpiH, {
      label: "Rasio Tabungan",
      value: `${stats.savingsRate}%`,
      subtext: "Target ideal ≥ 20% dari pemasukan",
      bg: WHITE,
      badge: stats.savingsRate >= 20 ? "IDEAL" : null,
      valueSize: 36,
    });

    const lowerY = cursorY + kpiH + gap;
    const footerH = 44;
    const lowerH = height - margin - footerH - gap - lowerY;
    const leftW = Math.round(contentW * 0.56);
    const rightW = contentW - leftW - gap;

    drawBarChart(
      ctx,
      margin,
      lowerY,
      leftW,
      lowerH,
      stats.chartBuckets,
      stats.chartTitle
    );

    const expH = Math.round(lowerH * 0.62);
    const incH = lowerH - expH - gap;

    drawCategoryCard(ctx, margin + leftW + gap, lowerY, rightW, expH, {
      title: "Top Pengeluaran",
      rows: stats.expenseRows,
      maxRows: 4,
      badgeBg: CORAL,
      currency: stats.currency,
      locale: stats.locale,
      hideAmounts: options.hideAmounts,
      emptyText: `Belum ada pengeluaran pada ${stats.periodLabel}.`,
    });

    drawCategoryCard(
      ctx,
      margin + leftW + gap,
      lowerY + expH + gap,
      rightW,
      incH,
      {
        title: "Top Pemasukan",
        rows: stats.incomeRows,
        maxRows: 2,
        badgeBg: GREEN,
        currency: stats.currency,
        locale: stats.locale,
        hideAmounts: options.hideAmounts,
        emptyText: `Belum ada pemasukan pada ${stats.periodLabel}.`,
      }
    );
  } else if (options.format === "feed") {
    // 1080x1350 4:5 Feed Card Layout
    const kpiH = 148;
    const kpiW = (contentW - gap) / 2;

    drawKpiCard(ctx, margin, cursorY, kpiW, kpiH, {
      label: "Pemasukan",
      value: incomeStr,
      subtext: prevIncomeSub,
      bg: GREEN,
      badge: stats.incomeDelta,
      valueSize: 32,
    });
    drawKpiCard(ctx, margin + kpiW + gap, cursorY, kpiW, kpiH, {
      label: "Pengeluaran",
      value: expenseStr,
      subtext: prevExpenseSub,
      bg: CORAL,
      badge: stats.expenseDelta,
      valueSize: 32,
    });

    const row2Y = cursorY + kpiH + gap;
    drawKpiCard(ctx, margin, row2Y, kpiW, kpiH, {
      label: "Arus Kas Bersih",
      value: netStr,
      subtext: prevNetSub,
      bg: stats.currentNet >= 0 ? YELLOW : ORANGE,
      badge: stats.netDelta,
      valueSize: 32,
    });
    drawKpiCard(ctx, margin + kpiW + gap, row2Y, kpiW, kpiH, {
      label: "Rasio Tabungan",
      value: `${stats.savingsRate}%`,
      subtext: "Target ideal ≥ 20% dari pemasukan",
      bg: WHITE,
      badge: stats.savingsRate >= 20 ? "IDEAL" : null,
      valueSize: 38,
    });

    const chartY = row2Y + kpiH + gap;
    const chartH = 310;
    drawBarChart(
      ctx,
      margin,
      chartY,
      contentW,
      chartH,
      stats.chartBuckets,
      stats.chartTitle
    );

    const catY = chartY + chartH + gap;
    const footerH = 44;
    const catH = height - margin - footerH - gap - catY;
    drawCategoryCard(ctx, margin, catY, contentW, catH, {
      title: "Top Pengeluaran per Kategori",
      rows: stats.expenseRows,
      maxRows: 5,
      badgeBg: CORAL,
      currency: stats.currency,
      locale: stats.locale,
      hideAmounts: options.hideAmounts,
      emptyText: `Belum ada pengeluaran pada ${stats.periodLabel}.`,
    });
  } else {
    // 1080x1920 9:16 Vertical Story Layout
    const kpiH = 162;
    const kpiW = (contentW - gap) / 2;

    drawKpiCard(ctx, margin, cursorY, kpiW, kpiH, {
      label: "Pemasukan",
      value: incomeStr,
      subtext: prevIncomeSub,
      bg: GREEN,
      badge: stats.incomeDelta,
      valueSize: 34,
    });
    drawKpiCard(ctx, margin + kpiW + gap, cursorY, kpiW, kpiH, {
      label: "Pengeluaran",
      value: expenseStr,
      subtext: prevExpenseSub,
      bg: CORAL,
      badge: stats.expenseDelta,
      valueSize: 34,
    });

    const row2Y = cursorY + kpiH + gap;
    drawKpiCard(ctx, margin, row2Y, kpiW, kpiH, {
      label: "Arus Kas Bersih",
      value: netStr,
      subtext: prevNetSub,
      bg: stats.currentNet >= 0 ? YELLOW : ORANGE,
      badge: stats.netDelta,
      valueSize: 34,
    });
    drawKpiCard(ctx, margin + kpiW + gap, row2Y, kpiW, kpiH, {
      label: "Rasio Tabungan",
      value: `${stats.savingsRate}%`,
      subtext: "Target ideal ≥ 20% dari pemasukan",
      bg: WHITE,
      badge: stats.savingsRate >= 20 ? "IDEAL" : null,
      valueSize: 40,
    });

    const chartY = row2Y + kpiH + gap;
    const chartH = 380;
    drawBarChart(
      ctx,
      margin,
      chartY,
      contentW,
      chartH,
      stats.chartBuckets,
      stats.chartTitle
    );

    const expY = chartY + chartH + gap;
    const expH = 440;
    drawCategoryCard(ctx, margin, expY, contentW, expH, {
      title: "Pengeluaran per Kategori",
      rows: stats.expenseRows,
      maxRows: 5,
      badgeBg: CORAL,
      currency: stats.currency,
      locale: stats.locale,
      hideAmounts: options.hideAmounts,
      emptyText: `Belum ada pengeluaran pada ${stats.periodLabel}.`,
    });

    const incY = expY + expH + gap;
    const footerH = 44;
    const incH = height - margin - footerH - gap - incY;
    drawCategoryCard(ctx, margin, incY, contentW, incH, {
      title: "Pemasukan per Kategori",
      rows: stats.incomeRows,
      maxRows: 4,
      badgeBg: GREEN,
      currency: stats.currency,
      locale: stats.locale,
      hideAmounts: options.hideAmounts,
      emptyText: `Belum ada pemasukan pada ${stats.periodLabel}.`,
    });
  }

  // Footer watermark
  const footerY = height - margin - 14;
  ctx.font = `800 18px ${FONT_SANS}`;
  ctx.fillStyle = MUTED;
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText("CatatDong · Ringkasan Statistik Keuangan", margin, footerY);

  const exportDate = new Intl.DateTimeFormat(stats.locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());
  ctx.font = `700 17px ${FONT_MONO}`;
  ctx.textAlign = "right";
  ctx.fillText(`Diekspor ${exportDate}`, width - margin, footerY);
}
