/** Stała strefa: serwer i przeglądarka muszą wyrenderować ten sam tekst. */
const day = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" });
const time = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });
export const formatDay = (d: string | Date) => day.format(new Date(d));
export const formatTime = (d: string | Date) => time.format(new Date(d));
