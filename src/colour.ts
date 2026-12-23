import { tidyName } from './names.js';
import { findParty } from './parties.js';
import { Problem } from './problem.js';

/** For columns and rows that are not a party. They are kept apart from each other and from the largest parties. */
export const spareColours = ['#7A3FA0', '#B8860B', '#2B5FA8', '#C9629A', '#5C7A1E', '#8F2D56', '#3F8FCB', '#A8501A'];

/** Colour words a writer can use instead of a hex code. */
export const colourNames: Record<string, string> = {
  red: '#D92632', orange: '#E88A00', gold: '#C79A00', yellow: '#F2CF1D', lime: '#8DC63F', green: '#02A95B', teal: '#0B7A75', turquoise: '#12B6CF',
  blue: '#0087DC', navy: '#1D3557', purple: '#7A3FA0', pink: '#E0559A', maroon: '#7D1128', brown: '#8A4B20', grey: '#737373', gray: '#737373', black: '#231F20',
};

export type Paint = (name: string, usual?: string) => string;

function hexOf(typed: string): string | undefined {
  const word = typed.trim().toLowerCase();
  if (Object.hasOwn(colourNames, word)) return colourNames[word];
  const party = findParty(word);
  if (party) return party.colour;
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(word)) return undefined;
  return word.length === 4 ? `#${[...word.slice(1)].map((c) => c + c).join('')}` : word;
}

// "Lab" and "Labour" are the same party, so a colour chosen for one is used for the other.
const key = (name: string) => { const party = findParty(name); return party ? `party:${party.name}` : tidyName(name); };

export function readColours(typed: string): [string, string][] {
  return typed.split(',').filter((part) => part.trim()).map((part) => { const [name = '', colour = ''] = part.split('='); return [name.trim(), colour.trim()]; });
}

/** Colours come from the chart's own text first, then from the code, then the party, then the next spare one. */
export function painter(inText: string | undefined, inCode: Record<string, string> = {}): Paint {
  const chosen = new Map<string, string>();
  for (const [name, colour] of [...Object.entries(inCode), ...readColours(inText ?? '')]) {
    const hex = hexOf(colour);
    if (!hex || !name) throw new Problem(`Write colours like this: Residents = purple, Others = #888888. The names you can use are ${Object.keys(colourNames).filter((word) => word !== 'gray').join(', ')}.`);
    chosen.set(key(name), hex);
  }
  const given = new Map<string, string>();
  return (name, usual) => {
    const known = chosen.get(key(name)) ?? findParty(name)?.colour ?? usual ?? given.get(key(name));
    if (known) return known;
    const next = spareColours[given.size % spareColours.length]!;
    given.set(key(name), next);
    return next;
  };
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
function lightness(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** The WCAG contrast between two colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [x, y] = [lightness(a), lightness(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Black or white, whichever is easier to read on a colour. One of them always reaches 4.5 to 1. */
export const textOn = (hex: string): string => (contrast(hex, '#ffffff') >= contrast(hex, '#000000') ? '#fff' : '#000');

/** A darker shade to outline a colour that would be hard to see on white, such as SNP yellow. Stronger colours need none. */
export function edgeOf(hex: string): string | undefined {
  if (contrast(hex, '#ffffff') >= 3) return undefined;
  for (let keep = 0.95; keep > 0; keep -= 0.05) {
    const darker = `#${channels(hex).map((value) => Math.round(value * keep).toString(16).padStart(2, '0')).join('')}`;
    if (contrast(darker, '#ffffff') >= 4) return darker;
  }
  return '#000000';
}
