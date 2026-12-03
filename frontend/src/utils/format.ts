/** Today's date as YYYY-MM-DD in the user's own timezone (not UTC). */
export function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** The calendar day of a saved research date, free of timezone shifts. */
export function dayKey(value: string | null | undefined): string {
  return (value ?? "").slice(0, 10);
}

export function formatDay(value: string | null | undefined): string {
  const [year, month, day] = dayKey(value).split("-").map(Number);
  if (!year || !month || !day) return "—";
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Returns a safe http(s) link, or null. Bare domains get https:// added. */
export function safeUrl(value: string | null | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Distinct non-empty values (case-insensitive), sorted alphabetically. */
export function uniqueValues(values: (string | null | undefined)[]): string[] {
  const seen = new Map<string, string>();
  for (const value of values) {
    const text = value?.trim();
    if (text && !seen.has(text.toLowerCase())) seen.set(text.toLowerCase(), text);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export function sameText(a: string | null | undefined, b: string): boolean {
  return (a ?? "").trim().toLowerCase() === b.trim().toLowerCase();
}

/** How many records carry each value, largest first. */
export function countBy<T>(records: T[], pick: (record: T) => string[]) {
  const counts = new Map<string, number>();
  for (const record of records) {
    for (const value of new Set(pick(record).filter(Boolean))) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Research notes per month for the 12 months ending now (or at the latest note). */
export function monthlyActivity(dates: string[]) {
  const months = dates.map(date => dayKey(date).slice(0, 7)).filter(m => m.length === 7);
  const sorted = [todayISO().slice(0, 7), ...months].sort();
  const latest = sorted[sorted.length - 1];
  const [year, month] = latest.split("-").map(Number);

  const buckets = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(year, month - 12 + index, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return {
      key,
      label: date.toLocaleDateString(undefined, { month: "short" }),
      fullLabel: date.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
      count: months.filter(m => m === key).length,
    };
  });

  return { buckets, earlier: months.filter(m => m < buckets[0].key).length };
}
