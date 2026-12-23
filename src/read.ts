import { Problem } from './problem.js';

/** What each setting does, in words for the person writing the chart. */
export const settingsHelp: [name: string, about: string][] = [
  ['title', 'The heading above the chart'],
  ['subtitle', 'A smaller line under the title'],
  ['type', 'election, bar or line'],
  ['show', 'percent, votes or both. Percentages are worked out from the numbers you type'],
  ['result', 'For an election: worked out from the numbers, such as Green gain from Labour. Write your own, or no to leave it out'],
  ['since', 'For an election: what the change is measured from, such as May 2026'],
  ['swing', 'For an election, if you want it: two parties, such as Reform to Green'],
  ['sort', 'yes puts the biggest first, no keeps your order'],
  ['colours', 'Parties have their own. To choose others: Residents = purple, Others = #888888'],
  ['unit', 'What the numbers are, such as % or £ or doors'],
  ['note', 'Anything to say underneath, such as the turnout'],
  ['source', 'Where the numbers come from'],
];

export type ChartType = 'election' | 'bar' | 'line';
export interface Settings { title?: string; subtitle?: string; type?: string; show?: string; result?: string; since?: string; swing?: string; sort?: string; colours?: string; unit?: string; note?: string; source?: string }
export interface Table { settings: Settings; type: ChartType; columns: string[]; lines: { label: string; typed: string[] }[] }

/** A chart written as data. `columns` names the numbers, and each row is a label followed by its values. */
export interface ChartData extends Omit<Settings, 'colours' | 'type' | 'sort'> {
  type?: ChartType;
  sort?: boolean;
  colours?: Record<string, string>;
  columns: string[];
  rows: [label: string, ...values: (string | number | null | undefined)[]][];
}

const settingNames = settingsHelp.map(([name]) => name);
const most = { columns: 8, rows: 40 };

export function choice(settings: Settings, name: 'type' | 'show' | 'sort', options: string[], usual: string, alike: Record<string, string> = {}): string {
  const typed = (settings[name] || usual).trim().toLowerCase();
  const value = Object.hasOwn(alike, typed) ? alike[typed]! : typed;
  if (!options.includes(value)) throw new Problem(`"${name}" has to be ${options.slice(0, -1).join(', ')} or ${options.at(-1)}.`);
  return value;
}
export const sorted = (settings: Settings, usual: 'yes' | 'no') => choice(settings, 'sort', ['yes', 'no'], usual, { true: 'yes', false: 'no' }) === 'yes';

// One line of a table: tabs from a spreadsheet, | from Markdown, or commas. Quotes keep a comma inside a cell.
function cut(line: string): { cells: string[]; commas: boolean } {
  if (line.includes('\t')) return { cells: line.split('\t').map(unquote), commas: false };
  if (line.includes('|')) return { cells: line.trim().replace(/^\||\|$/g, '').split('|').map(unquote), commas: false };
  return { cells: (line.match(/(?:^|,)(?:\s*"(?:[^"]|"")*"\s*(?=,|$)|[^,]*)/g) ?? []).map((cell, i) => unquote(i ? cell.slice(1) : cell.replace(/^,/, ''))), commas: true };
}
const unquote = (cell: string) => { const text = cell.trim(); return /^".*"$/.test(text) ? text.slice(1, -1).replace(/""/g, '"').trim() : text; };

const thousands = /(?<![\d.,"])\d{1,3}(?:,\d{3})+(?![\d.,"])/g;
function row(line: string, most: number): { label: string; typed: string[] } {
  const { cells: [label = '', ...typed], commas } = cut(line);
  const whole = commas ? line.match(thousands) : null;
  // "Green, 1,101" could be one number or two. It is only taken as one when nothing else fits.
  if (whole && /,\s/.test(line)) {
    const [, ...joined] = cut(line.replace(thousands, (number) => number.replace(/,/g, ''))).cells;
    if (typed.length > most && joined.length <= most) return { label, typed: joined };
    if (typed.length <= most) throw new Problem(`"${whole[0]}" in the row "${label}" could be one number or two. Write ${whole[0].replace(/,/g, '')} for one, or put a space after the comma for two.`);
  }
  if (typed.length > most) throw new Problem(`The row "${label}" has more numbers than there are columns. Write 1101 instead of 1,101.`);
  return { label, typed };
}

function checked(settings: Settings, columns: string[], count: number): { settings: Settings; type: ChartType; columns: string[] } {
  const type = choice(settings, 'type', ['election', 'bar', 'line'], 'bar', { elections: 'election', result: 'election', results: 'election', bars: 'bar', lines: 'line' }) as ChartType;
  if (!columns.length || columns.some((name) => !name)) throw new Problem('The first row needs a name for every column, such as: Election, Green, Reform');
  if (columns.length > most.columns) throw new Problem(`A chart can have up to ${most.columns} columns of numbers.`);
  if (count > most.rows) throw new Problem(`A chart can have up to ${most.rows} rows.`);
  return { settings, type, columns };
}

/** Reads the settings and table out of a chart's text. Throws an error with a message for the writer if it cannot. */
export function readChart(text: string): Table {
  const settings: Settings = {};
  const lines = text.split(/\r\n|\r|\n/).filter((line) => line.trim());
  while (lines.length) {
    const found = /^\s*([a-z]+)\s*:(.*)$/i.exec(lines[0]!);
    if (!found) break;
    const name = found[1]!.toLowerCase().replace(/^colou?rs?$/, 'colours');
    if (!settingNames.includes(name)) throw new Problem(`There is no setting called "${found[1]}". You can use: ${settingNames.join(', ')}.`);
    settings[name as keyof Settings] = found[2]!.trim();
    lines.shift();
  }
  // The line of dashes under the headings of a Markdown table.
  const table = lines.filter((line) => !/^[\s|:-]*-[\s|:-]*\|[\s|:-]*$/.test(line));
  choice(settings, 'type', ['election', 'bar', 'line'], 'bar', { elections: 'election', result: 'election', results: 'election', bars: 'bar', lines: 'line' });
  if (table.length < 2) throw new Problem('Add a row of column names, then at least one row of numbers.');
  const [, ...columns] = cut(table[0]!).cells;
  const head = checked(settings, columns, table.length - 1);
  return { ...head, lines: table.slice(1).map((line) => row(line, columns.length)) };
}

export function fromData({ columns, rows, colours: _, sort, ...settings }: ChartData): Table {
  if (!rows.length) throw new Problem('Add some numbers to show.');
  const head = checked({ ...settings, ...(sort === undefined ? {} : { sort: sort ? 'yes' : 'no' }) }, columns, rows.length);
  return { ...head, lines: rows.map(([label, ...values]) => {
    if (values.length > columns.length) throw new Problem(`The row "${label}" has more numbers than there are columns.`);
    return { label, typed: values.map((value) => (value == null ? '' : String(value))) };
  }) };
}

/** A typed number, or null for a gap. A dash or "n/a" is a gap too. */
export function number(typed: string | undefined, label: string): number | null {
  const value = (typed ?? '').replace(/[%£,\s]/g, '').replace(/^[−–](?=\d)/, '-');
  if (!value || /^([-–—]|n\/?a|none)$/i.test(value)) return null;
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(value) || Math.abs(Number(value)) > 1e12) throw new Problem(`"${typed}" in the row "${label}" is not a number this chart can use.`);
  return Number(value);
}
