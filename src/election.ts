import { painter, textOn } from './colour.js';
import { bySize, escape, fill, total, type Drawn } from './html.js';
import { tidyName } from './names.js';
import { findParty } from './parties.js';
import { Problem } from './problem.js';
import { choice, number, sorted, type Table } from './read.js';

const headings = {
  votes: /^votes?$/i, share: /^(share|%|percent(age)?|(vote )?share( of (the )?vote)?|vote ?%)$/i, before: /^(before|previous(ly)?|last time|share before|previous share)$/i,
  votesBefore: /^(votes before|previous votes|votes last time)$/i, change: /^(change|\+\/-|±)$/i, candidate: /^(candidate|name)s?$/i,
};
const signed = (value: number) => { const text = Math.abs(value).toFixed(1); return Number(text) === 0 ? text : `${value > 0 ? '+' : '−'}${text}`; };
const count = (value: number | null) => value?.toLocaleString('en-GB') ?? '';
const percent = (value: number | null) => (value === null ? '' : `${value.toFixed(1)}%`);

/** An election result: one bar for each party, with its share and how that has changed. */
export function election({ settings, columns, lines }: Table, colours?: Record<string, string>): Drawn {
  const place = (pattern: RegExp) => { const at = columns.findIndex((name) => pattern.test(name)); return at < 0 ? undefined : at; };
  const at = { votes: place(headings.votes), share: place(headings.share), before: place(headings.before), votesBefore: place(headings.votesBefore), change: place(headings.change), candidate: place(headings.candidate) };
  const known = Object.values(at);
  const odd = columns.find((_, i) => !known.includes(i));
  if (odd) throw new Problem(`An election chart has no column called "${odd}", or has it twice. You can use: Votes, Share, Before, Votes before, Change, Candidate.`);
  if (at.votes === undefined && at.share === undefined) throw new Problem('An election chart needs a column called Votes or Share.');
  const column = (i: number | undefined) => lines.map(({ label, typed }) => (i === undefined ? null : number(typed[i], label)));
  const [votes, share, before, votesBefore, change] = [column(at.votes), column(at.share), column(at.before), column(at.votesBefore), column(at.change)];
  if ([...votes, ...share, ...before, ...votesBefore].some((value) => value !== null && value < 0)) throw new Problem('Votes and shares cannot be below zero.');
  const tooBig = [...share, ...before].find((value) => value !== null && value > 100);
  if (tooBig != null) throw new Problem(`Share and Before are percentages, so ${count(tooBig)} is too big. If it is a number of votes, call the column Votes or Votes before.`);
  const shares = (typed: (number | null)[], counted: (number | null)[]) => { const all = total(counted); return typed.map((value, i) => value ?? (counted[i] != null && all ? (counted[i]! / all) * 100 : null)); };
  const [now, then] = [shares(share, votes), shares(before, votesBefore)];
  if (!now.some((value) => value)) throw new Problem('Add some numbers to show.');
  const show = choice(settings, 'show', ['percent', 'votes', 'both'], 'percent', { '%': 'percent', percentage: 'percent', percentages: 'percent', share: 'percent', vote: 'votes' });
  if (show !== 'percent' && at.votes === undefined) throw new Problem('To show votes, add a column called Votes.');

  const paint = painter(settings.colours, colours);
  const typedRows = lines.map(({ label, typed }, i) => ({
    label, candidate: at.candidate === undefined ? '' : typed[at.candidate] ?? '', votes: votes[i]!, share: now[i]!, colour: paint(label),
    change: change[i] ?? (now[i] != null && then[i] != null ? now[i]! - then[i]! : null),
  }));
  const rows = sorted(settings, 'yes') ? bySize(typedRows, (row) => row.share ?? 0) : typedRows;
  const size = (row: (typeof rows)[number]) => (show === 'votes' ? row.votes : row.share);
  const biggest = Math.max(...rows.map((row) => size(row) ?? 0)) || 1;
  const changed = rows.some((row) => row.change !== null);
  const since = settings.since ? `since ${escape(settings.since)}` : '';
  const changeHeading = show === 'votes' ? `Share ${since || 'change'}` : since ? since.replace('s', 'S') : 'Change';
  const heading = changed || show === 'both' ? `<div class="uk-chart-result uk-chart-head"><span class="uk-chart-label"></span><span class="uk-chart-track"></span>${show === 'both' ? '<span class="uk-chart-votes">Votes</span>' : ''}${changed ? `<span class="uk-chart-change">${changeHeading}</span>` : ''}</div>` : '';
  const bars = rows.map((row) => {
    const value = size(row);
    const width = ((value ?? 0) / biggest) * 100;
    const inside = width >= 50;
    const label = `<b${inside ? ` style="color:${textOn(row.colour)}"` : ''}>${show === 'votes' ? count(value) : percent(value)}</b>`;
    const way = row.change === null || Number(row.change.toFixed(1)) === 0 ? '' : row.change > 0 ? ' uk-chart-up' : ' uk-chart-down';
    return `<div class="uk-chart-result"><span class="uk-chart-label">${escape(row.label)}${row.candidate ? `<small>${escape(row.candidate)}</small>` : ''}</span>`
      + `<span class="uk-chart-track">${value ? `<i style="width:${width.toFixed(1)}%;${fill(row.colour)}">${inside ? label : ''}</i>` : ''}${inside ? '' : label}</span>`
      + `${show === 'both' ? `<span class="uk-chart-votes">${count(row.votes)}</span>` : ''}${changed ? `<span class="uk-chart-change${way}">${row.change === null ? '' : signed(row.change)}</span>` : ''}</div>`;
  }).join('');
  const has = { votes: at.votes !== undefined, candidate: at.candidate !== undefined };
  const extra = swing(settings.swing, rows);
  return {
    plot: `<div class="uk-chart-plot${show === 'both' ? ' uk-chart-has-votes' : ''}${changed ? ' uk-chart-has-change' : ''}"${show === 'both' ? ` style="--votes:${Math.max(...rows.map((row) => count(row.votes).length))}ch"` : ''} aria-hidden="true">${heading}${bars}</div>`,
    ...(extra ? { extra } : {}),
    numbers: [
      ['Party', ...(has.candidate ? ['Candidate'] : []), ...(has.votes ? ['Votes'] : []), 'Share', ...(changed ? [`Change in share${settings.since ? ` since ${settings.since}` : ''}`] : [])],
      ...rows.map((row) => [row.label, ...(has.candidate ? [row.candidate] : []), ...(has.votes ? [count(row.votes)] : []), percent(row.share), ...(changed ? [row.change === null ? '' : signed(row.change)] : [])]),
    ],
  };
}

// The usual British measure: half the gap between how much one party rose and the other fell.
function swing(typed: string | undefined, rows: { label: string; change: number | null }[]): string | undefined {
  if (!typed || /^no$/i.test(typed)) return undefined;
  const pair = typed.replace(/^from\s+/i, '').split(/\s+to\s+/i).map((name) => name.trim());
  if (pair.length !== 2) throw new Problem('Write the swing as two parties, such as: Reform to Green');
  const [from, to] = pair.map((name) => {
    const party = findParty(name);
    const row = rows.find(({ label }) => tidyName(label) === tidyName(name)) ?? (party && rows.find(({ label }) => findParty(label) === party)) ?? rows.find(({ label }) => label.toLowerCase().startsWith(name.toLowerCase()));
    if (!row) throw new Problem(`The swing names "${name}", but there is no row for them.`);
    if (row.change === null) throw new Problem(`To work out the swing, ${row.label} needs a number for last time.`);
    return { label: row.label, change: row.change };
  }) as [{ label: string; change: number }, { label: string; change: number }];
  const points = (to.change - from.change) / 2;
  if (Number(points.toFixed(1)) === 0) return `No swing between ${from.label} and ${to.label}`;
  return `Swing of ${Math.abs(points).toFixed(1)} points from ${points > 0 ? from.label : to.label} to ${points > 0 ? to.label : from.label}`;
}
