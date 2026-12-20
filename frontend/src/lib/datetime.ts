const IST_TIMEZONE = "Asia/Kolkata";

// Backend SQLite se aayi naive UTC timestamp ko parse karta hai
function parseAsUtc(isoString: string): Date {
  const hasTimezone =
    isoString.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(isoString);
  return new Date(hasTimezone ? isoString : `${isoString}Z`);
}

// Display date & time in Asia/Kolkata (IST)
export function formatIST(isoString: string | null): string {
  if (!isoString) return "—";
  const date = parseAsUtc(isoString);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

// Convert stored UTC timestamp -> "YYYY-MM-DDTHH:mm" in Asia/Kolkata for <input type="datetime-local">
export function toISTInputValue(isoString: string | null): string {
  if (!isoString) return "";
  const date = parseAsUtc(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

// Convert <input type="datetime-local"> picked as IST -> ISO string with +05:30 offset
export function istInputToISO(value: string): string | null {
  if (!value) return null;
  return `${value}:00+05:30`;
}
