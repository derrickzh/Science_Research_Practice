// Calendar days as 'YYYY-MM-DD' in my own time zone. Sums with days never touch hours, so a clock change cannot add or lose one.
export type Day = string;
const two = (n: number) => String(n).padStart(2, '0');
export const dayOf = (at: number | Date): Day => { const d = new Date(at); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const count = (day: Day) => { const [y, m, d] = day.split('-').map(Number) as [number, number, number]; return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const from = (n: number): Day => new Date(n * 864e5).toISOString().slice(0, 10);
export const addDays = (day: Day, n: number): Day => from(count(day) + n);
/** How many days `b` comes after `a`. */
export const daysTo = (a: Day, b: Day) => count(b) - count(a);
/** The Monday of that week. */
export const weekOf = (day: Day): Day => addDays(day, -((count(day) + 3) % 7)); // 1 January 1970 was a Thursday
export const isDay = (v: unknown): v is Day => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && from(count(v)) === v;
/** Noon of that day, a moment that is safely inside it. */
export const noonOf = (day: Day) => { const [y, m, d] = day.split('-').map(Number) as [number, number, number]; return new Date(y, m - 1, d, 12); };
/** The day an answer was given. New answers carry it, so traveling to another time zone never moves old ones. */
export const dayIn = (a: { at: number; day?: Day }): Day => a.day ?? dayOf(a.at);
