import { painter } from './colour.js';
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
  const typedRows = lines.map(({ label, typed }, i) => {
    const moved = change[i] ?? (now[i] != null && then[i] != null ? now[i]! - then[i]! : null);
    const past = then[i] ?? (now[i] != null && moved !== null ? Math.max(0, now[i]! - moved) : null);
    return { label, candidate: at.candidate === undefined ? '' : typed[at.candidate] ?? '', votes: votes[i]!, share: now[i]!, colour: paint(label), change: moved, past, pastVotes: votesBefore[i]! };
  });
  const rows = sorted(settings, 'yes') ? bySize(typedRows, (row) => row.share ?? 0) : typedRows;
  type Result = (typeof rows)[number];
  const size = (row: Result) => (show === 'votes' ? row.votes : row.share);
  const past = (row: Result) => (show === 'votes' ? row.pastVotes : row.past);
  const biggest = Math.max(...rows.flatMap((row) => [size(row) ?? 0, past(row) ?? 0])) || 1;
  const changed = rows.some((row) => row.change !== null);
  const compared = rows.some((row) => past(row));
  const since = settings.since ? escape(settings.since) : '';
  // The numbers have columns of their own, so no text is ever read against a party's colour.
  const cells = (row?: Result) => {
    const cell = (name: string, text: string) => `<span class="uk-chart-${name}">${text}</span>`;
    const way = !row || row.change === null || Number(row.change.toFixed(1)) === 0 ? '' : row.change > 0 ? ' uk-chart-up' : ' uk-chart-down';
    return `${show === 'percent' ? '' : cell(show === 'votes' ? 'share' : 'votes', row ? count(row.votes) : 'Votes')}${show === 'votes' ? '' : cell('share', row ? percent(row.share) : show === 'both' || changed ? 'Share' : '')}`
      + `${changed ? cell(`change${way}`, row ? (row.change === null ? '' : signed(row.change)) : show === 'votes' ? 'Share change' : compared || !since ? 'Change' : `Since ${since}`) : ''}`;
  };
  const key = compared ? `<i></i>${since || 'Last time'}` : '';
  const heading = changed || show === 'both' || compared ? `<div class="uk-chart-result uk-chart-head"><span class="uk-chart-label"></span><span class="uk-chart-track">${key}</span>${cells()}</div>` : '';
  const bar = (value: number | null, colour: string, name = '') => (value ? `<i${name} style="width:${((value / biggest) * 100).toFixed(1)}%;${fill(colour)}"></i>` : '');
  const bars = rows.map((row) => `<div class="uk-chart-result"><span class="uk-chart-label">${escape(row.label)}${row.candidate ? `<small>${escape(row.candidate)}</small>` : ''}</span>`
    + `<span class="uk-chart-track">${bar(size(row), row.colour)}${bar(past(row), row.colour, ' class="uk-chart-before"')}</span>${cells(row)}</div>`).join('');
  const has = { votes: at.votes !== undefined, candidate: at.candidate !== undefined };
  const extra = swing(settings.swing, rows);
  const headline = outcome(settings.result, rows);
  return {
    plot: `<div class="uk-chart-plot${show === 'both' ? ' uk-chart-has-votes' : ''}${changed ? ' uk-chart-has-change' : ''}" style="--main:${Math.max(5, ...rows.map((row) => (show === 'votes' ? count(row.votes) : percent(row.share)).length))}ch${show === 'both' ? `;--votes:${Math.max(5, ...rows.map((row) => count(row.votes).length))}ch` : ''}" aria-hidden="true">${heading}${bars}</div>`,
    ...(headline ? { headline } : {}),
    ...(extra ? { extra } : {}),
    numbers: [
      ['Party', ...(has.candidate ? ['Candidate'] : []), ...(has.votes ? ['Votes'] : []), 'Share', ...(changed ? [`Change in share${settings.since ? ` since ${settings.since}` : ''}`] : [])],
      ...rows.map((row) => [row.label, ...(has.candidate ? [row.candidate] : []), ...(has.votes ? [count(row.votes)] : []), percent(row.share), ...(changed ? [row.change === null ? '' : signed(row.change)] : [])]),
    ],
  };
}

// "Green gain from Labour". Worked out when the numbers leave no doubt about who won, now and last time.
function outcome(typed: string | undefined, rows: { label: string; share: number | null; past: number | null }[]): string | undefined {
  if (typed && !/^(yes|auto)$/i.test(typed)) return /^no(ne)?$/i.test(typed) ? undefined : typed;
  // Two rows for one party means a ward with several seats, where shares do not say who gained what.
  if (new Set(rows.map(({ label }) => findParty(label)?.name ?? tidyName(label))).size < rows.length) return undefined;
  const winner = (size: (row: (typeof rows)[number]) => number | null) => {
    const [first, second] = [...rows].sort((a, b) => (size(b) ?? 0) - (size(a) ?? 0));
    const top = first && size(first);
    // A bigger party could be missing from the table, or be hidden inside "Others".
    const missing = 100 - total(rows.map(size));
    return !top || findParty(first.label)?.name === 'Others' || top <= (second ? size(second) ?? 0 : 0) || top <= missing ? undefined : first;
  };
  const [now, then] = [winner(({ share }) => share), winner(({ past }) => past)];
  if (!now || !then) return undefined;
  return now === then ? `${now.label} hold` : `${now.label} gain from ${then.label}`;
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
