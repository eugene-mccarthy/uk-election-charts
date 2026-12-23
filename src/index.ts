import { election } from './election.js';
import { graph } from './graph.js';
import { escape } from './html.js';
import { Problem } from './problem.js';
import { fromData, readChart, type ChartData } from './read.js';

export { colourNames, contrast, edgeOf, spareColours } from './colour.js';
export { findParty, parties, type Party } from './parties.js';
export { Problem } from './problem.js';
export { readChart, settingsHelp, type ChartData, type ChartType, type Settings, type Table } from './read.js';
export { starters } from './starters.js';

export interface ChartOptions {
  /** Colours for names, such as { Residents: 'purple', Labour: '#cc0000' }. A colour in the chart's own text beats these. */
  colours?: Record<string, string>;
  /** The colour for a plain bar chart, where the bars are not parties. */
  barColour?: string;
}

/**
 * Turns a chart, written as text or given as data, into HTML. It never runs a script and needs only styles.css.
 * If something is wrong with the chart, the HTML says what, in words for the person who wrote it.
 */
export function drawChart(chart: string | ChartData, options: ChartOptions = {}): string {
  try {
    const table = typeof chart === 'string' ? readChart(chart) : fromData(chart);
    const colours = { ...options.colours, ...(typeof chart === 'string' ? {} : chart.colours) };
    const { title, subtitle, note, source } = table.settings;
    const { plot, headline, extra, numbers } = table.type === 'election' ? election(table, colours) : graph(table, colours, options.barColour);
    const [head = [], ...body] = numbers;
    const list = `<details${table.type === 'line' ? ' class="uk-chart-print"' : ''}><summary>Show the numbers</summary><div class="uk-chart-table"><table><thead><tr>${head.map((name) => (name ? `<th scope="col">${escape(name)}</th>` : '<td></td>')).join('')}</tr></thead><tbody>${body.map(([label = '', ...rest]) => `<tr><th scope="row">${escape(label)}</th>${rest.map((cell) => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
    const under = [extra, note].filter(Boolean).map((line) => `<p class="uk-chart-note">${escape(line!)}</p>`).join('');
    const caption = title || subtitle ? `<figcaption>${escape(title ?? '')}${subtitle ? `<span>${escape(subtitle)}</span>` : ''}</figcaption>` : '';
    return `<figure class="uk-chart"${caption ? '' : ' aria-label="Chart"'}>${caption}${headline ? `<p class="uk-chart-headline">${escape(headline)}</p>` : ''}${plot}${under}${list}${source ? `<p class="uk-chart-source">Source: ${escape(source)}</p>` : ''}</figure>`;
  } catch (error) {
    if (!(error instanceof Problem)) throw error;
    return `<figure class="uk-chart uk-chart-problem" aria-label="Chart"><p><strong>This chart is not ready yet.</strong> ${escape(error.message)}</p></figure>`;
  }
}
