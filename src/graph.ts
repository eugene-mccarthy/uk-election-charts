import { edgeOf, painter, type Paint } from './colour.js';
import { bySize, escape, fill, total, type Drawn } from './html.js';
import { findParty } from './parties.js';
import { Problem } from './problem.js';
import { choice, number, sorted, type Table } from './read.js';

type Row = { label: string; values: (number | null)[] };
type Say = (value: number) => string;

/** Bars and lines, for any numbers. */
export function graph({ settings, type, columns, lines }: Table, colours?: Record<string, string>, plain?: string): Drawn {
  let rows: Row[] = lines.map(({ label, typed }) => ({ label, values: columns.map((_, i) => number(typed[i], label)) }));
  const show = choice(settings, 'show', ['percent', 'votes', 'numbers', 'both'], 'numbers', { '%': 'percent', percentage: 'percent', percentages: 'percent', share: 'percent', vote: 'votes' });
  if (show === 'both') throw new Problem('Only an election chart can show both. Choose percent or votes.');
  // If every number was typed with the same sign, that is the unit.
  const typed = lines.flatMap((line) => line.typed).filter((cell) => /\d/.test(cell));
  let unit = settings.unit ?? ['%', '£'].find((sign) => typed.every((cell) => cell.includes(sign))) ?? '';
  if (show === 'percent' && unit !== '%') {
    if (rows.some(({ values }) => values.some((value) => value !== null && value < 0))) throw new Problem('Numbers below zero cannot be turned into percentages. Take out "show".');
    // Each bar is a share of its column, such as one election. Each point on a line is a share of its row.
    const down = columns.map((_, i) => total(rows.map(({ values }) => values[i])));
    rows = rows.map(({ label, values }) => ({ label, values: values.map((value, i) => { const all = type === 'bar' ? down[i]! : total(values); return value === null || !all ? null : Number(((value / all) * 100).toFixed(1)); }) }));
    unit = '%';
  }
  const all = rows.flatMap(({ values }) => values.filter((value) => value !== null));
  if (!all.length) throw new Problem('Add some numbers to show.');
  if (sorted(settings, 'no')) {
    if (type === 'line') throw new Problem('A line chart keeps the order you type. Take out "sort".');
    rows = bySize(rows, ({ values }) => values.at(-1) ?? -Infinity);
  }
  // Every number gets as many decimal places as the longest, so 15.0 beside 46.1 does not become 15.
  const places = Math.min(2, Math.max(...all.map((value) => (String(value).split('.')[1] ?? '').length)));
  const plus = all.some((value) => value < 0);
  const write = (value: number, minimumFractionDigits: number) => {
    const digits = Math.abs(value).toLocaleString('en-GB', { minimumFractionDigits, maximumFractionDigits: 2 });
    return `${value < 0 ? '−' : plus && value > 0 ? '+' : ''}${unit === '£' ? '£' : ''}${digits}${unit === '%' ? '%' : unit && unit !== '£' ? ` ${unit}` : ''}`;
  };
  const say = (value: number) => write(value, places);
  // A line chart has little room beside it, so a unit that is a word is said once, above.
  const word = unit && unit !== '%' && unit !== '£' ? unit : '';
  const bare = (value: number, least: number) => { const text = write(value, least); return word ? text.slice(0, -word.length - 1) : text; };
  const paint = painter(settings.colours, colours);
  return {
    plot: type === 'bar' ? bars(columns, rows, paint, say, plain) : lineGraph(columns, rows, paint, (value) => bare(value, places), (step) => bare(step, 0), word),
    numbers: [['', ...columns], ...rows.map(({ label, values }) => [label, ...values.map((value) => (value === null ? 'None' : say(value)))])],
  };
}

function bars(columns: string[], rows: Row[], paint: Paint, say: Say, plain = '#2B5FA8'): string {
  const all = rows.flatMap(({ values }) => values.map((value) => value ?? 0));
  const [low, high] = [Math.min(0, ...all), Math.max(0, ...all)];
  const single = columns.length === 1;
  // With one column the bars are told apart by their row, so a row named after a party takes its colour.
  const colours = single ? rows.map(({ label }) => paint(label, plain)) : columns.map((name) => paint(name));
  // With more, each bar says which column it is, so nobody has to match it to a key by colour.
  const texts = rows.map(({ values }) => values.map((value, i) => (value === null ? '' : `${say(value)}${single ? '' : ` ${columns[i]}`}`)));
  const room = Math.min(20, Math.max(...texts.flat().map((text) => text.length))) + 1;
  const width = (value: number) => `calc((100% - ${room}ch) * ${(value / (high - low || 1)).toFixed(4)})`;
  return `<div class="uk-chart-plot" aria-hidden="true">${rows.map(({ label, values }, row) => `<div class="uk-chart-row"><span class="uk-chart-label">${escape(label)}</span><span class="uk-chart-bars${low < 0 ? ' uk-chart-both-ways' : ''}">${values.map((value, i) => (value === null ? '' : `<span class="uk-chart-bar${value < 0 ? ' uk-chart-below' : ''}"><i style="margin-left:${width((value < 0 ? value : 0) - low)};width:${width(Math.abs(value))};${fill(colours[single ? row : i]!)}"></i><span><b>${escape(say(value))}</b>${single ? '' : ` ${escape(columns[i]!)}`}</span></span>`)).join('')}</span></div>`).join('')}</div>`;
}

// Round numbers around the lowest and highest values, and the steps between them.
function scale(low: number, high: number) {
  const rough = (high - low || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough * 0.9999) ?? 10 * power;
  const [first, final] = [Math.floor(low / step + 1e-9), Math.ceil((high || (low ? 0 : 1)) / step - 1e-9)];
  return { bottom: first * step, top: final * step, steps: Array.from({ length: final - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12))) };
}

// Each line has its own shape as well as its own colour, for colour-blind readers and black and white printing.
const shapes = ['M-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0Z', 'M-4-4H4V4H-4Z', 'M0-5.4L5.4 4.2H-5.4Z', 'M0-5.8L5.8 0L0 5.8L-5.8 0Z', 'M0 5.4L5.4-4.2H-5.4Z', 'M-1.8-5.2H1.8V-1.8H5.2V1.8H1.8V5.2H-1.8V1.8H-5.2V-1.8H-1.8Z', 'M0-5.5L5.2-1.7L3.2 4.5H-3.2L-5.2-1.7Z', 'M-5.6-3H5.6V3H-5.6Z'];
const marker = (i: number, colour: string, place = '', title = '', extra = '') => `<svg class="uk-chart-marker${extra}" viewBox="-8 -8 16 16"${place ? ` style="${place}"` : ''}>${title ? `<title>${escape(title)}</title>` : ''}<path d="${shapes[i]}" style="fill:${colour};stroke:${edgeOf(colour) ?? '#fff'}"/></svg>`;

const wrapAt = 20;
const lineHeight = 1.2; // rem, for a name at the end of a line
const shorten = (name: string) => findParty(name)?.short ?? (name.length <= 6 ? name : `${name.slice(0, 5).trim()}…`);

function lineGraph(columns: string[], rows: Row[], paint: Paint, say: Say, sayStep: Say, unit: string): string {
  const all = rows.flatMap(({ values }) => values.filter((value) => value !== null));
  const { bottom, top, steps } = scale(Math.min(0, ...all), Math.max(0, ...all));
  const colours = columns.map((name) => paint(name));
  const x = (row: number) => Number((((row + 0.5) / rows.length) * 100).toFixed(2));
  const y = (value: number) => Number((((top - value) / (top - bottom)) * 100).toFixed(2));
  const grid = steps.map((step) => `<span class="uk-chart-step${step === 0 && bottom < 0 ? ' uk-chart-zero' : ''}" style="top:${y(step)}%"><b>${escape(sayStep(step))}</b></span>`).join('');

  // There is only room for some of the labels and shapes, and fewer on a phone. The newest always has both.
  const longest = Math.max(...rows.flatMap(({ label }) => label.split(/\s+/)).map((word) => word.length)) + 1;
  const fits = (wide: number, narrow: number) => ({ wide: Math.ceil(rows.length / Math.max(1, wide)), narrow: Math.ceil(rows.length / Math.max(1, narrow)) });
  const width = (texts: string[], cap: number) => Math.min(cap, Math.max(...texts.map((text) => text.length)));
  const axis = width(steps.map(sayStep), 14);
  const narrowEnds = width(columns.flatMap((name, i) => rows.map(({ values }) => (values[i] == null ? '' : `${shorten(name)} ${say(values[i])}`))), 14);
  const every = fits(Math.min(12, Math.floor(60 / longest)), Math.min(5, Math.floor((31 - axis - narrowEnds) / longest))); // 31: the characters across a phone
  const marked = fits(12, 8);
  const shown = (row: number, gap: number) => (rows.length - 1 - row) % gap === 0;
  const only = (row: number, gaps: typeof every) => (shown(row, gaps.wide) ? (shown(row, gaps.narrow) ? '' : ' uk-chart-wide') : shown(row, gaps.narrow) ? ' uk-chart-narrow' : undefined);

  const paths = columns.map((_, i) => {
    // A gap in the numbers is a gap in the line.
    let pen = 'M';
    const path = rows.map(({ values }, row) => { const value = values[i]; if (value == null) { pen = 'M'; return ''; } const point = `${pen}${x(row)} ${y(value)}`; pen = 'L'; return point; }).join('');
    const edge = edgeOf(colours[i]!);
    const stroke = (colour: string, width: number) => `<path d="${path}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    return `${edge ? stroke(edge, 4.5) : ''}${stroke(colours[i]!, edge ? 2.75 : 2.5)}`;
  }).join('');
  const markers = columns.flatMap((name, i) => rows.map(({ label, values }, row) => {
    const value = values[i];
    if (value == null) return '';
    const alone = values.length > 0 && rows[row - 1]?.values[i] == null && rows[row + 1]?.values[i] == null;
    const when = alone ? '' : only(row, marked);
    return when === undefined ? '' : marker(i, colours[i]!, `left:${x(row)}%;top:${y(value)}%`, `${name}, ${label}: ${say(value)}`, when);
  })).join('');

  // Each line is named beside its last number. Names that would touch are moved apart, and a thin rule joins each to its line.
  const ends = columns.flatMap((name, i) => {
    const row = rows.findLastIndex(({ values }) => values[i] != null);
    if (row < 0) return [];
    const value = rows[row]!.values[i]!;
    const text = `${name} ${say(value)}`;
    return [{ name, i, row, value, text, tall: Math.ceil(text.length / wrapAt) * lineHeight, from: y(value), at: y(value) }];
  }).sort((a, b) => a.at - b.at || a.i - b.i);
  const height = Math.max(17, total(ends.map(({ tall }) => tall)) + 1);
  const gap = (a: { tall: number }, b: { tall: number }) => ((a.tall + b.tall) / 2 / height) * 100;
  ends.forEach((end, n) => { const above = ends[n - 1]; if (above) end.at = Math.max(end.at, above.at + gap(above, end)); });
  for (let n = ends.length - 1; n >= 0; n -= 1) { const below = ends[n + 1]; ends[n]!.at = Math.min(ends[n]!.at, below ? below.at - gap(ends[n]!, below) : 100); }
  const rules = ends.map(({ row, from }) => `<path d="M${x(row)} ${from}H100" class="uk-chart-rule${row < rows.length - 1 ? ' uk-chart-early' : ''}" vector-effect="non-scaling-stroke"/>`).join('');
  const joins = ends.map(({ from, at }) => `<path d="M0 ${from}L100 ${at.toFixed(2)}" class="uk-chart-rule" vector-effect="non-scaling-stroke"/>`).join('');
  const names = ends.map(({ name, i, value, at }) => `<span class="uk-chart-end" style="top:${at.toFixed(2)}%">${marker(i, colours[i]!)}<span><span class="uk-chart-wide">${escape(name)}</span><span class="uk-chart-narrow">${escape(shorten(name))}</span> <b>${escape(say(value))}</b></span></span>`).join('');
  const key = ends.some(({ name }) => shorten(name) !== name) ? `<ul class="uk-chart-key uk-chart-narrow">${ends.map(({ name, i }) => `<li>${marker(i, colours[i]!)}${escape(name)}${shorten(name) === name ? '' : ` (${escape(shorten(name))})`}</li>`).join('')}</ul>` : '';
  const labels = rows.map(({ label }, row) => { const when = only(row, every); return when === undefined ? '' : `<span class="uk-chart-tick${when}" style="grid-column:${row + 1}">${escape(label)}</span>`; }).join('');
  const sizes = `--height:${height.toFixed(1)}rem;--rows:${rows.length};--every:${every.wide};--every-narrow:${every.narrow};--axis:${axis}ch;--ends:${width(ends.map(({ text }) => text), wrapAt)}ch;--ends-narrow:${narrowEnds}ch`;
  return `<div class="uk-chart-plot uk-chart-line" style="${sizes}" aria-hidden="true">${unit ? `<span class="uk-chart-unit">${escape(unit)}</span>` : ''}<div class="uk-chart-area">${grid}<svg class="uk-chart-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${rules}${paths}</svg><svg class="uk-chart-joins" viewBox="0 0 100 100" preserveAspectRatio="none">${joins}</svg>${markers}${names}</div><div class="uk-chart-ticks">${labels}</div>${key}</div>`;
}
