const pad = (n: number) => String(n).padStart(2, '0');

/** Her local date as YYYY-MM-DD. */
export const todayLocal = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** First moment at HH:MM (her local time) on or after startDate that is still in the future, as an ISO instant. */
export const firstOccurrence = (startDate: string, hhmm: string): string => {
  const now = Date.now();
  const d = new Date(`${startDate}T${hhmm}`);
  while (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.toISOString();
};
