export const LEVELS = ['CREW', 'OFFICER', 'BOARD'] as const;
export type Level = (typeof LEVELS)[number];
