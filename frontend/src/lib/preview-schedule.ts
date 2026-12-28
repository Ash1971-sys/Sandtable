export const zones = {
  "America/New_York": "New York",
  "Europe/London": "London",
  "Asia/Kolkata": "New Delhi",
  "Asia/Tokyo": "Tokyo",
  "America/Los_Angeles": "Los Angeles",
  "UTC": "UTC",
};

const day = 86_400_000;

export function previewSchedule(date: string, time: string, zone: keyof typeof zones) {
  const first = Date.parse(date + "T" + time + ":00Z");
  if (!Number.isFinite(first)) return [];
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  // Sample both sides of each offset change. A skipped or repeated hour
  // has zero or two matching instants, which the preview shows explicitly.
  function local(instant: number) {
    const p = Object.fromEntries(fmt.formatToParts(instant).map(({ type, value }) => [type, value]));
    return Date.parse(p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute + ":00Z");
  }
  return Array.from({ length: 7 }, (_, index) => {
    const wall = first + index * day;
    const offsets = new Set([wall - day, wall + day].map(t => local(t) - t));
    const utc = Array.from(offsets, offset => wall - offset)
      .filter(t => local(t) === wall).sort((a, b) => a - b)
      .map(t => new Date(t).toISOString());
    return { date: new Date(wall).toISOString().slice(0, 10), time, zone, utc };
  });
}
