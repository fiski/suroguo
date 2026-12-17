export const DEPARTURE = new Date('2030-09-01T00:00:00Z');

export interface Countdown { days: number; hours: number; minutes: number; seconds: number; departed: boolean }

export function countdown(now: Date, target = DEPARTURE): Countdown {
  const left = Math.floor((target.getTime() - now.getTime()) / 1000);
  if (left <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, departed: true };
  return {
    days: Math.floor(left / 86400),
    hours: Math.floor((left % 86400) / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
    departed: false,
  };
}
