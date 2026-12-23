import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast, drawChart, edgeOf, findParty, parties, readChart, starters } from '../dist/index.js';

const text = (html) => html.replace(/<title>.*?<\/title>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const plot = (html) => html.slice(0, html.indexOf('<details'));
const works = (chart, options) => { const html = drawChart(chart, options); assert.ok(!html.includes('uk-chart-problem'), text(html)); return html; };

test('the starters all draw a chart', () => { for (const chart of Object.values(starters)) works(chart); });

const result = 'type: election\nsince: May 2026\nswing: Reform to Green\n\nParty, Votes, Before\nOthers, 92,\nLib Dem, 130, 21.2\nGreen, 1101, 35.8\nConservative, 404, 8.9\nReform UK, 359, 21.1\nLabour, 303, 4.5';

test('an election works out shares, changes and the swing from votes', () => {
  const shown = text(works(result));
  assert.match(shown, /May 2026 Share Change Green 46\.1% \+10\.3 Conservative 16\.9% \+8\.0 Reform UK 15\.0% −6\.1 Labour 12\.7% \+8\.2 Lib Dem 5\.4% −15\.8 Others 3\.9%/);
  assert.match(shown, /Swing of 8\.2 points from Reform UK to Green/);
});
test('a swing the other way is told the right way round, whatever the parties are called', () => {
  assert.match(works(result.replace('Reform to Green', 'Greens to RUK')), /Swing of 8\.2 points from Reform UK to Green/);
});
test('an election can show votes, both, typed shares and earlier votes', () => {
  assert.match(text(works(`show: votes\n${result}`)), /Votes Share change Green 1,101 \+10\.3/);
  assert.match(text(works(`show: both\n${result}`)), /Votes Share Change Green 1,101 46\.1% \+10\.3/);
  assert.match(text(works('type: election\nParty, Share, Change\nGreen, 46.1, +10.3')), /Green 46\.1% \+10\.3/);
  assert.match(text(works('type: election\nParty, Votes, Votes before\nGreen, 60, 50\nReform, 40, 50')), /Green 60\.0% \+10\.0 Reform 40\.0% −10\.0/);
});
const headline = (chart) => /uk-chart-headline">(.*?)</.exec(works(chart))?.[1];
const seat = (rows, settings = '') => headline(`type: election\n${settings}\nParty, Votes, Before\n${rows}`);
test('says who gained or held the seat', () => {
  assert.equal(headline(result), 'Green hold');
  assert.equal(seat('Labour, 30, 60\nGreen, 50, 20\nReform, 20, 20'), 'Green gain from Labour');
  assert.equal(headline('type: election\nParty, Share, Change\nGreen, 60, 30\nLabour, 40, -30'), 'Green gain from Labour');
  assert.equal(headline('type: election\nParty, Votes, Votes before\nGreen, 60, 40\nLabour, 40, 60'), 'Green gain from Labour');
});
test('the result can be written by hand or left out', () => {
  assert.equal(seat('Green, 50, 20\nLabour, 30, 60', 'result: Green gain, by <4 votes'), 'Green gain, by &#60;4 votes');
  assert.equal(seat('Green, 50, 20\nLabour, 30, 60', 'result: no'), undefined);
});
test('no result is claimed when the numbers leave a doubt', () => {
  assert.equal(seat('Green, 50, \nLabour, 30, '), undefined, 'nothing about last time');
  assert.equal(seat('Green, 50, 40\nLabour, 50, 60'), undefined, 'a tie');
  assert.equal(seat('Green, 50, 20\nLabour, 30, 25'), undefined, 'last winner may not be listed');
  assert.equal(seat('Green, 50, 20\nOthers, 30, 80'), undefined, 'last winner is inside Others');
  assert.equal(seat('Green, 50, 60\nLabour, 30, 20\nLabour, 20, 20'), undefined, 'several seats');
});
test('numbers are never written on a party colour', () => {
  for (const chart of [result, ...Object.values(starters)]) assert.ok(!/<i [^>]*>[^<]/.test(works(chart)));
});

test('a party with no votes gets no bar', () => {
  assert.equal(works('type: election\nParty, Votes\nGreen, 10\nLabour, 0').match(/<i /g).length, 1);
});

test('bars and lines can turn numbers into percentages, and can go below zero', () => {
  assert.match(text(works('show: percent\nParty, Votes\nGreen, 3\nReform, 1')), /Green 75% Reform 25%/);
  assert.match(text(works('type: line\nshow: percentage\nYear, Green, Reform\n2024, 1, 1\n2026, 3, 1')), /2026 75% 25%/);
  for (const type of ['bar', 'line']) assert.match(text(works(`type: ${type}\nParty, Change\nGreen, 10.3\nReform, -6.1`)), /Green \+10\.3 Reform −6\.1/);
});
test('a sign typed on every number becomes the unit', () => {
  assert.match(text(works('Party, Share\nGreen, 12%\nReform, 9%')), /Green 12% Reform 9%/);
  assert.match(text(works('Item, Cost\nLeaflets, £120\nStamps, £9')), /£120/);
});
test('sorting puts Others last', () => {
  assert.match(text(works('sort: yes\nArea, Doors\nNorth, 5\nOther, 9\nSouth, 7')), /South 7 North 5 Other 9/);
});

test('every way of writing a party finds it', () => {
  for (const [typed, name] of [['labour', 'Labour'], ['The Labour Party', 'Labour'], ['Labour & Co-operative Party', 'Labour'], ['Lab', 'Labour'], ['Tories', 'Conservative'], ['LIB DEMS', 'Liberal Democrat'], ['LD', 'Liberal Democrat'], ['Green (hold)', 'Green'], ['Reform', 'Reform UK'], ['Sinn Fein', 'Sinn Féin'], ['Sinn Féin', 'Sinn Féin'], ['Democratic Unionist Party', 'DUP'], ['S.N.P.', 'SNP'], ['Plaid', 'Plaid Cymru'], ['Green Party NI', 'Green Party Northern Ireland'], ['Yorkshire Party', 'Yorkshire'], ['Your Party', 'Your Party'], ['Ind', 'Independent'], ['Other', 'Others']]) assert.equal(findParty(typed)?.name, name, typed);
});
test('places and other words are not taken for parties', () => {
  for (const typed of ['Green Lane', 'Labour costs', 'Yorkshire', 'Workers', 'Conservation', '']) assert.equal(findParty(typed), undefined, typed);
});
test('no name belongs to two parties, and every colour can be seen', () => {
  for (const party of parties) {
    assert.match(party.colour, /^#[0-9A-F]{6}$/);
    for (const name of [party.name, ...party.also].filter((n) => findParty(n))) assert.equal(findParty(name), party, name);
    assert.ok(contrast(edgeOf(party.colour) ?? party.colour, '#ffffff') >= 3, party.name);
  }
});
test('the largest parties use their national colours, and pale ones get an outline', () => {
  const html = works('type: election\nParty, Votes\nLabour, 5\nConservative, 4\nSNP, 3\nGreen, 3\nReform, 2\nLib Dem, 1');
  for (const colour of ['#E4003B', '#0087DC', '#FDF38E', '#02A95B', '#12B6CF', '#FAA61A']) assert.ok(html.includes(`background:${colour}`), colour);
  assert.match(html, /background:#FDF38E;border:1px solid #/);
  assert.ok(!/background:#E4003B;border/.test(html));
});

test('colours can be changed in the text and from code, and the text wins', () => {
  const chart = 'Party, Votes\nResidents, 1\nLabour Party, 2';
  assert.match(works(`colours: Residents = purple, Lab = #abc\n${chart}`), /#7A3FA0.*#aabbcc/);
  assert.match(works(chart, { colours: { residents: 'purple', Labour: '#abc' } }), /#7A3FA0.*#aabbcc/);
  assert.match(works(`colors: Residents = navy\n${chart}`, { colours: { Residents: 'purple' } }), /#1D3557/);
  assert.match(works('Month, Doors\nMay, 3', { barColour: '#123456' }), /#123456/);
});
test('the same name keeps the same spare colour', () => {
  const colours = works('type: election\nParty, Votes\nTown First, 3\nVillage Voice, 2\nTown First, 1').match(/background:#\w+/g);
  assert.equal(colours[0], colours[2]);
  assert.notEqual(colours[0], colours[1]);
});

test('a chart can be given as data', () => {
  const html = works({ type: 'election', title: 'Example', swing: 'Reform to Green', colours: { Green: '#123456' }, columns: ['Votes', 'Before'], rows: [['Green', 60, 40], ['Reform', 40, null], ['Labour', 0, 10]].map((row) => (row[0] === 'Reform' ? ['Reform', 40, 50] : row)) });
  assert.match(text(html), /Green 60\.0% \+20\.0/);
  assert.match(html, /#123456/);
  assert.match(drawChart({ columns: ['A'], rows: [] }), /some numbers/);
});

test('tables can come from a spreadsheet, Markdown or a CSV file', () => {
  assert.match(works('Party\tVotes\nGreen\t1,101'), /1,101/);
  assert.match(text(works('| Party | Votes |\n|---|---:|\n| Green | 1,101 |')), /Green 1,101/);
  assert.match(text(works('Party,Votes\n"Green, hold","1,101"\r\nLabour,303')), /Green, hold 1,101 Labour 303/);
  assert.deepEqual(readChart('title: Ward: share\ntype: line\n\nYear, Green, Reform\n2024, 57.6%,\n2026, 35.8, 21.1').lines, [{ label: '2024', typed: ['57.6%', ''] }, { label: '2026', typed: ['35.8', '21.1'] }]);
});
test('a comma inside a number is understood, or asked about', () => {
  assert.match(text(works('Party, Votes\nGreen, 1,101')), /Green 1,101/);
  assert.match(drawChart('Party, Votes, Before\nGreen, 1,101'), /could be one number or two/);
  assert.match(text(works('Party,A,B\nGreen,110,359')), /Green 110 A 359 B/);
});
test('a line chart says a unit that is a word once', () => {
  const shown = text(plot(works('type: line\nunit: doors\nMonth, Us\nMay, 1200\nJune, 900')));
  assert.equal(shown.match(/doors/g).length, 1);
  assert.match(shown, /Us 900/);
});
test('dashes and n/a are gaps', () => {
  assert.match(text(works('type: line\nYear, Green\n2024, -\n2025, n/a\n2026, 5')), /2024 None 2025 None 2026 5/);
});

test('says what is wrong instead of drawing a wrong chart', () => {
  for (const [chart, says] of [['', /column names/], ['type: pie\nA, B\nC, 1', /election, bar or line/], ['Party, Votes\nGreen, 1, 2, 3', /more numbers/], ['Party, Votes\nGreen, lots', /not a number/], [`Party, Votes\nGreen, ${'9'.repeat(400)}`, /not a number/], ['type: election\nParty, Doors\nGreen, 1', /no column called/], ['type: election\nParty, Share\nGreen, 1101', /too big/], ['type: election\nswing: SNP to Green\nParty, Votes, Before\nGreen, 1, 2', /no row for them/], ['turnout: 5\nA, B\nC, 1', /no setting called/], ['colours: Green = x;y\nA, B\nC, 1', /Write colours/], ['type: constructor\nA, B\nC, 1', /has to be/], ['colours: Green = constructor\nA, B\nC, 1', /Write colours/], ['Party, Votes\nGreen,', /some numbers/]]) {
    assert.match(drawChart(chart), /uk-chart-problem/, chart);
    assert.match(drawChart(chart), says, chart);
  }
});

test('awkward but fair input still draws', () => {
  const long = 'A very long residents and ratepayers association name that goes on';
  works(`type: election\nParty, Votes, Before, Candidate\n${long}, 5, 2, Somebody With A Long Name\nGreen, 0, 0,`);
  works(`type: line\nYear, ${Array.from({ length: 8 }, (_, i) => `${long} ${i}`).join(', ')}\n2024, 1, 1, 1, 1, 1, 1, 1, 1`);
  works(`type: line\nDay, Green\n${Array.from({ length: 40 }, (_, i) => `Day ${i}, ${i}`).join('\n')}`);
  for (const type of ['bar', 'line']) for (const value of ['0', '0.001', '-5', '999999999999']) assert.ok(!/NaN|Infinity|undefined/.test(works(`type: ${type}\nA, B\nC, ${value}`)), `${type} ${value}`);
});
test('names at the ends of lines never sit closer than their height', () => {
  const html = works('type: line\nYear, A, B, C, D, E\n2024, 1, 1, 1, 1, 1\n2026, 5, 5, 5, 5, 5.1');
  const tops = [...html.matchAll(/uk-chart-end" style="top:([\d.]+)%/g)].map((m) => Number(m[1]));
  assert.equal(tops.length, 5);
  for (let i = 1; i < tops.length; i += 1) assert.ok(tops[i] - tops[i - 1] >= 6.9);
});

test('nothing typed can become HTML', () => {
  const nasty = '"><script>alert(1)</script>';
  for (const type of ['bar', 'line']) {
    const html = works(`title: ${nasty}\ntype: ${type}\nunit: ${nasty}\nsource: ${nasty}\nRow, ${nasty}, B\n${nasty}, 1, 2`);
    assert.ok(!html.includes('<script') && !html.includes('""'), html);
  }
  assert.ok(!works(`title: x\nsubtitle: ${nasty}\nnote: ${nasty}\nsince: ${nasty}\ntype: election\nParty, Votes, Before, Candidate\n${nasty}, 5, 2, ${nasty}`).includes('<script'));
  assert.ok(!drawChart(`A, B\n${nasty}, ${nasty}`).includes('<script'));
  assert.ok(!drawChart({ title: nasty, columns: [nasty], rows: [[nasty, nasty]] }).includes('<script'));
  assert.ok(!drawChart('A, B\nC, 1', { barColour: 'red' }).includes('uk-chart-problem'));
});
