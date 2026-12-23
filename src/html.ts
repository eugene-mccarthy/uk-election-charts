import { edgeOf } from './colour.js';

/** Everything a person typed goes through here before it reaches the page. */
export const escape = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A filled colour, with a darker outline if it is too pale to see on white. */
export const fill = (hex: string): string => { const edge = edgeOf(hex); return `background:${hex}${edge ? `;border:1px solid ${edge}` : ''}`; };

export const total = (values: (number | null | undefined)[]): number => values.reduce<number>((sum, value) => sum + (value ?? 0), 0);

const last = (label: string) => /^(all )?others?$/i.test(label);
/** Biggest first, with "Others" always at the end. */
export const bySize = <T extends { label: string }>(rows: T[], size: (row: T) => number): T[] => [...rows].sort((a, b) => Number(last(a.label)) - Number(last(b.label)) || size(b) - size(a));

export interface Drawn { plot: string; headline?: string; extra?: string; numbers: string[][] }
