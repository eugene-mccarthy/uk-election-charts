// Writes examples/index.html, which shows every example beside the text that made it. Run with: npm run examples
import { writeFileSync } from 'node:fs';
import { drawChart } from '../dist/index.js';
import { examples } from './charts.js';

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const parts = Object.entries(examples).map(([name, text]) => `<section id="${name}"><pre>${escape(text)}</pre>${drawChart(text)}</section>`).join('\n');
writeFileSync(new URL('./index.html', import.meta.url), `<!doctype html>
<html lang="en-GB">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>uk-election-charts examples</title>
<link rel="stylesheet" href="../styles.css">
<style>
  body { max-width: 46rem; margin: 2rem auto; padding: 0 1rem; font: 1rem/1.5 system-ui, sans-serif; color: #231f20; }
  pre { overflow-x: auto; padding: 1rem; background: #f4f5f4; font-size: 0.8125rem; }
  .uk-chart.uk-chart { margin: 1rem 0 3rem; }
  @media print { pre { display: none; } }
</style>
<h1>uk-election-charts</h1>
<p>Every place, person and number here is made up.</p>
${parts}
</html>
`);
