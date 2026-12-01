import type { MetricUnit, Units } from "./types";

const METRIC_IN_MM: Record<MetricUnit, number> = { mm: 1, cm: 10, m: 1000 };

function trimZeros(s: string): string {
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export function formatArchitectural(inches: number): string {
  const sign = inches < 0 ? "-" : "";
  let sixteenths = Math.round(Math.abs(inches) * 16);
  const feet = Math.floor(sixteenths / (12 * 16));
  sixteenths -= feet * 12 * 16;
  const whole = Math.floor(sixteenths / 16);
  const frac = sixteenths - whole * 16;
  let fracText = "";
  if (frac > 0) {
    const g = gcd(frac, 16);
    fracText = ` ${frac / g}/${16 / g}`;
  }
  const inchText = `${whole}${fracText}"`;
  return feet > 0 ? `${sign}${feet}'-${inchText}` : `${sign}${inchText}`;
}

export function formatDistance(value: number, units: Units): string {
  if (!Number.isFinite(value)) return String(value);
  if (units.system === "architectural") return formatArchitectural(value);
  const text = value.toFixed(units.precision);
  return units.system === "metric" ? `${trimZeros(text)} ${units.metricUnit}` : text;
}

export function formatPoint(p: { x: number; y: number }, units: Units): string {
  if (units.system === "decimal") return `${p.x.toFixed(units.precision)}, ${p.y.toFixed(units.precision)}`;
  return `${formatDistance(p.x, units)}, ${formatDistance(p.y, units)}`;
}

export function formatAngle(radians: number): string {
  let deg = (radians * 180) / Math.PI;
  deg = ((deg % 360) + 360) % 360;
  return `${trimZeros(deg.toFixed(2))}°`;
}

const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i;

function parseNumber(text: string): number | null {
  const t = text.trim();
  return NUMBER.test(t) ? Number(t) : null;
}

function parseInches(text: string): number | null {
  const t = text.trim();
  if (t === "") return 0;
  const mixed = /^(\d+)[- ](\d+)\/(\d+)$/.exec(t);
  if (mixed) {
    const den = Number(mixed[3]);
    return den === 0 ? null : Number(mixed[1]) + Number(mixed[2]) / den;
  }
  const frac = /^(\d+)\/(\d+)$/.exec(t);
  if (frac) {
    const den = Number(frac[2]);
    return den === 0 ? null : Number(frac[1]) / den;
  }
  return parseNumber(t);
}

export function parseArchitectural(text: string): number | null {
  let t = text.trim();
  let sign = 1;
  if (t.startsWith("-")) {
    sign = -1;
    t = t.slice(1).trim();
  } else if (t.startsWith("+")) t = t.slice(1).trim();
  const feetAt = t.indexOf("'");
  let feet = 0;
  if (feetAt >= 0) {
    const f = parseNumber(t.slice(0, feetAt));
    if (f === null) return null;
    feet = f;
    t = t.slice(feetAt + 1).trim();
    if (t.startsWith("-")) t = t.slice(1).trim();
  }
  if (t.endsWith('"')) t = t.slice(0, -1).trim();
  const inches = parseInches(t);
  if (inches === null) return null;
  return sign * (feet * 12 + inches);
}

export function parseDistance(text: string, units: Units): number | null {
  const t = text.trim();
  if (t === "") return null;
  if (units.system === "architectural") return parseArchitectural(t);
  if (units.system === "metric") {
    const m = /^(.*?)(mm|cm|m)$/i.exec(t);
    if (m) {
      const n = parseNumber(m[1]);
      if (n === null) return null;
      const suffix = m[2].toLowerCase() as MetricUnit;
      return (n * METRIC_IN_MM[suffix]) / METRIC_IN_MM[units.metricUnit];
    }
  }
  return parseNumber(t);
}

export function parseAngle(text: string): number | null {
  const t = text.trim().replace(/[d°]$/i, "");
  const n = parseNumber(t);
  return n === null ? null : (n * Math.PI) / 180;
}

export function unitsToHeader(units: Units): { insunits: number; lunits: number; luprec: number } {
  if (units.system === "architectural") return { insunits: 1, lunits: 4, luprec: 4 };
  if (units.system === "metric") {
    const insunits = units.metricUnit === "mm" ? 4 : units.metricUnit === "cm" ? 5 : 6;
    return { insunits, lunits: 2, luprec: units.precision };
  }
  return { insunits: 0, lunits: 2, luprec: units.precision };
}

export function unitsFromHeader(
  insunits: number | undefined,
  lunits: number | undefined,
  luprec: number | undefined,
): Units {
  const precision = luprec !== undefined && luprec >= 0 && luprec <= 8 ? luprec : 4;
  if (lunits === 4 || lunits === 5) return { system: "architectural", precision, metricUnit: "mm" };
  if (insunits === 4) return { system: "metric", precision, metricUnit: "mm" };
  if (insunits === 5) return { system: "metric", precision, metricUnit: "cm" };
  if (insunits === 6) return { system: "metric", precision, metricUnit: "m" };
  return { system: "decimal", precision, metricUnit: "mm" };
}
