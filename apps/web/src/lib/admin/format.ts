// Admin screens show times in Nepal, whatever the server's time zone is.

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Kathmandu",
});

/** "21 Dec 2026, 14:05" */
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

/** "50 kg", but "10 × 25 kg bag" when the unit is itself a pack size. */
export const formatQuantity = (quantity: number, unit: string) =>
  /^\d/.test(unit) ? `${quantity} × ${unit}` : `${quantity} ${unit}`;
