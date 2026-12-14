// Fechas, moneda, plurales y unidades, siempre en español de México.

import { ITEM_BY_SKU, START, TODAY } from "@/lib/engine";

const LOCALE = "es-MX";
const TIME_ZONE = "America/Mexico_City";
const DAY_MS = 864e5;

// Los días de la simulación son fechas de calendario (UTC), no instantes:
// se formatean en UTC para que no cambien de día según la zona del navegador.
const dayFormats = {
  /** sáb 12 dic */
  short: new Intl.DateTimeFormat(LOCALE, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }),
  /** 12 dic */
  compact: new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", timeZone: "UTC" }),
  /** 12 dic 2026 */
  medium: new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
  /** sábado, 12 de diciembre de 2026 */
  long: new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
} as const;

export type DayStyle = keyof typeof dayFormats;

const clean = (text: string) => text.replace(/\./g, "").replace(/,/g, "");

/** Fecha real del día `day` de la simulación. */
export const dayToDate = (day: number): Date => new Date(START + day * DAY_MS);

/** Fecha del día `day` de la simulación: "sáb 12 dic". */
export function formatDay(day: number, style: DayStyle = "compact"): string {
  const text = dayFormats[style].format(dayToDate(day));
  return style === "long" ? text : clean(text);
}

/** Fecha relativa al día de trabajo: "hoy", "ayer", "mañana" o "9 dic". */
export function formatRelativeDay(day: number): string {
  const diff = day - TODAY;
  if (diff === 0) return "hoy";
  if (diff === -1) return "ayer";
  if (diff === 1) return "mañana";
  return formatDay(day, "compact");
}

/** Hora a partir de minutos desde la medianoche: "11:54". */
export function formatMinute(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

/** Fecha y hora de un documento: "hoy 11:54" o "9 dic 17:52". */
export const formatDayTime = (day: number, minute: number): string =>
  `${formatRelativeDay(day)} ${formatMinute(minute)}`;

/** Minutos desde la medianoche en la Ciudad de México, para sellar las capturas. */
export function currentMinute(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TIME_ZONE,
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const money0 = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const money2 = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "MXN", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 0 });

/** Entero con separador de miles: "12,480". */
export const formatNumber = (n: number): string => integer.format(n);
/** Un decimal: "3.5". */
export const formatDecimal = (n: number): string => decimal.format(n);
/** Pesos sin centavos: "$24,343". */
export const formatMoney = (n: number): string => money0.format(n);
/** Pesos con centavos: "$185.00". */
export const formatMoneyExact = (n: number): string => money2.format(n);
/** Porcentaje a partir de una fracción: 0.97 → "97 %". */
export const formatPercent = (n: number): string => percent.format(n).replace(/\s?%/, " %");

/** Elige singular o plural según la cantidad. */
export const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** Cantidad con su sustantivo: "1 insumo", "9 insumos". */
export const countOf = (n: number, one: string, many: string): string =>
  `${formatNumber(n)} ${plural(n, one, many)}`;

/** Plural de una unidad de manejo (todas terminan en vocal). */
export const pluralUnit = (unit: string, qty: number): string => (qty === 1 ? unit : unit + "s");

/** Unidad de manejo del insumo, en singular o plural según la cantidad. */
export const unitOf = (sku: string, qty: number): string => pluralUnit(ITEM_BY_SKU[sku].unit, qty);

/** Cantidad con unidad: "10 cajas". */
export const formatQty = (sku: string, qty: number): string => `${formatNumber(qty)} ${unitOf(sku, qty)}`;

/** Días que alcanza la existencia: "12 días", "1 día" o "—" si no hay consumo. */
export function formatCoverDays(days: number): string {
  if (!Number.isFinite(days)) return "—";
  const rounded = Math.floor(days);
  return `${formatNumber(rounded)} ${plural(rounded, "día", "días")}`;
}

/** Iniciales de un nombre para el avatar: "Jorge Ramírez" → "JR". */
export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
