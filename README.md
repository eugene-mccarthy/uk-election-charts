# uk-election-charts

British election results, bar charts and line charts, made from plain text. Party colours, change since last time, and who gained or held the seat are built in.

![An election result chart. Green 37.8%, up 10.7. Conservative 28.2%, down 11.6. Then Reform UK, Labour and Lib Dem. The heading says: Green gain from Conservative.](docs/election.png)

- **Written as text.** Settings, then a table. You can paste the table from a spreadsheet.
- **No script on the page.** You get HTML and one stylesheet, so charts work in a static site or a CMS, and they print.
- **Does not rely on colour.** Every bar and line has its name and number beside it, and no text is written on a party's colour. Pale colours, such as SNP yellow, get a dark outline. Every chart has a table for screen readers.
- **Safe to use with other people's text.** Everything typed is escaped. If something is wrong, the chart says what, in plain words.
- **No dependencies.** Written in TypeScript.

Every place, person and number in these examples is made up.

## Install

It is not on npm. Install a release from GitHub:

```sh
npm install https://github.com/eugene-mccarthy/uk-election-charts/releases/download/v2.0.0/uk-election-charts-2.0.0.tgz
```

## Use

```js
import { drawChart } from 'uk-election-charts';
import 'uk-election-charts/styles.css'; // or link to the file from your page

const html = drawChart(`
title: Millbrook by-election
subtitle: Exampleshire County Council
type: election
since: May 2025
note: Turnout 38.4%

Party, Votes, Before
Green, 1482, 27.1
Conservative, 1105, 39.8
Reform UK, 734, 12.0
Labour, 391, 14.6
Lib Dem, 208, 6.5
`);
```

That draws the chart at the top of this page. You can also give it data:

```js
drawChart({
  type: 'election',
  title: 'Millbrook by-election',
  columns: ['Votes', 'Before'],
  rows: [['Green', 1482, 27.1], ['Conservative', 1105, 39.8]],
});
```

## Election results

The columns can be `Votes`, `Share`, `Before` (last time's share), `Votes before`, `Change` and `Candidate`, in any order. You need `Votes` or `Share`. Shares and changes are worked out if you leave them out.

The thinner, paler bar is last time.

If the numbers show who won now and last time, the chart says so: `Green gain from Conservative`, or `Green hold`. It says nothing if there is any doubt, such as a tie, a ward with several seats, or a missing party. The numbers cannot show everything, such as a councillor who changed party, or a poll that is not a result. For those, write your own with `result: Green gain from Labour`, or leave it out with `result: no`.

`show: both` gives the share and the votes. `show: votes` draws the bars from the votes.

![A chart with candidates' names, shares, votes and changes for six parties, including the SNP, Plaid Cymru and Sinn Féin.](docs/both.png)

## Bars

One column of numbers gives one bar for each row. More columns give a group of bars.

![Three wards, each with a bar for Green, Conservative and Labour.](docs/bars.png)

Numbers can go below zero.

![Change in vote share: Green up 10.8 points, down to Conservative down 11.6 points.](docs/change.png)

## Lines

```
title: Vote share in Millbrook
type: line

Election, Green, Conservative, Reform UK
May 2023, 21%, 41%,
May 2025, 27.1%, 39.8%, 12%
Dec 2026, 37.8%, 28.2%, 18.7%
```

A gap in the numbers is a gap in the line.

![Vote share over five elections for six parties. Each line has its name and last number at the end.](docs/line.png)

On a phone, names go above the bars, and lines use short names with a key.

<img src="docs/phone.png" width="375" alt="The election and line charts at phone width.">

## Settings

| Setting | What it does |
|---|---|
| `title`, `subtitle` | The heading, and a smaller line under it |
| `type` | `election`, `bar` or `line`. Without it you get bars |
| `show` | `percent`, `votes` or, for an election, `both`. Percentages are worked out from the numbers |
| `result` | For an election: who gained or held the seat. Worked out for you, or write your own, or `no` |
| `since` | For an election: what the change is measured from |
| `swing` | For an election, if you want it: two parties, such as `Reform to Green` |
| `sort` | `yes` puts the biggest first, with Others last. `no` keeps your order |
| `colours` | Such as `Residents = purple, Others = #888888` |
| `unit` | What the numbers are, such as `%`, `£` or `doors` |
| `note`, `source` | Lines underneath |

A chart can have up to 40 rows and 8 columns of numbers.

## Colours

More than 40 parties from England, Scotland, Wales and Northern Ireland have their national colours. The usual names all work: `Lib Dems`, `Liberal Democrats` and `LD` are the same party. [Where the colours come from](docs/colours.md).

To use other colours, in the text:

```
colours: Residents = purple, Labour = #cc0000
```

or in your code, for every chart:

```js
drawChart(text, { colours: { Residents: 'purple', Labour: '#cc0000' } });
```

A colour in the text beats one in the code, which beats the party's own. `barColour` sets the colour of plain bars that are not parties.

To fit the charts to your site, set any of these CSS variables on a parent: `--uk-chart-ink`, `--uk-chart-muted`, `--uk-chart-line`, `--uk-chart-track`, `--uk-chart-link`, `--uk-chart-up`, `--uk-chart-down`. The charts use your page's font.

## Also exported

- `readChart(text)` reads the text without drawing it, and throws a `Problem` if it cannot
- `settingsHelp` and `starters`, for building an editor
- `parties` and `findParty(name)`
- `edgeOf(hex)` and `contrast(a, b)`

## Working on it

```sh
npm install
npm test
npm run examples   # writes examples/index.html
```

## Licence

[MIT](LICENSE). Not connected with any political party.
