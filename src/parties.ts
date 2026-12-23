import { tidyName } from './names.js';

export interface Party {
  /** The name people know the party by. */
  name: string;
  /** A few letters, for narrow charts. */
  short: string;
  /** The party's recognised national colour, as six hex digits. */
  colour: string;
  /** Other ways people write the name. Capitals, accents, "The" and "Party" are ignored. */
  also: string[];
}

const party = (name: string, short: string, colour: string, ...also: string[]): Party => ({ name, short, colour, also });

// Where the colours come from is written up in docs/colours.md.
export const parties: Party[] = [
  party('Labour', 'Lab', '#E4003B', 'Lab', 'Labour and Co-operative', 'Labour Co-op', 'Lab Co-op', 'Scottish Labour', 'Welsh Labour'),
  party('Conservative', 'Con', '#0087DC', 'Con', 'Conservatives', 'Conservative and Unionist', 'Tory', 'Tories', 'Cons', 'Scottish Conservatives', 'Scottish Conservative and Unionist', 'Welsh Conservatives', 'NI Conservatives'),
  party('Liberal Democrat', 'LD', '#FAA61A', 'LD', 'Liberal Democrats', 'Lib Dem', 'Lib Dems', 'LibDem', 'LibDems', 'Lib Democrat', 'Lib Democrats', 'LDem', 'Scottish Liberal Democrats', 'Welsh Liberal Democrats'),
  party('Green', 'Grn', '#02A95B', 'Grn', 'Greens', 'GPEW', 'Green Party of England and Wales', 'Wales Green', 'Welsh Greens'),
  party('Reform UK', 'Ref', '#12B6CF', 'Ref', 'Reform', 'RUK', 'Brexit', 'Brexit Party'),
  party('Restore Britain', 'RB', '#182438', 'Restore'),
  party('Your Party', 'YP', '#FF3131'),
  party('Independent', 'Ind', '#94A3B8', 'Ind', 'Independents', 'Inds', 'No description', 'Non-affiliated', 'Unaffiliated'),
  party('Others', 'Oth', '#737373', 'Oth', 'Other', 'All others', 'Other parties'),

  // Scotland and Wales
  party('SNP', 'SNP', '#FDF38E', 'Scottish National', 'Scottish National Party'),
  party('Scottish Greens', 'Grn', '#00B140', 'Scottish Green'),
  party('Alba', 'Alba', '#005EB8'),
  party('Scottish Socialist', 'SSP', '#FF0000', 'Scottish Socialists'),
  party('Plaid Cymru', 'PC', '#005B54', 'Plaid', 'Plaid Cymru - The Party of Wales', 'Party of Wales'),
  party('Propel', 'Prop', '#0B8E36'),
  party('Gwlad', 'Gwl', '#FF8000'),
  party('Abolish the Welsh Assembly', 'Abol', '#810000', 'Abolish'),

  // Northern Ireland
  party('Sinn Féin', 'SF', '#02665F', 'SF', 'Sinn Fein'),
  party('DUP', 'DUP', '#D46A4C', 'Democratic Unionist', 'Democratic Unionists'),
  party('Alliance', 'All', '#F6CB2F', 'APNI', 'Alliance Party of Northern Ireland', 'Alliance NI'),
  party('UUP', 'UUP', '#6CA8C9', 'Ulster Unionist', 'Ulster Unionists'),
  party('SDLP', 'SDLP', '#2AA82C', 'Social Democratic and Labour', 'Social Democratic and Labour Party'),
  party('TUV', 'TUV', '#0C3A6A', 'Traditional Unionist Voice', 'Traditional Unionist'),
  party('Green Party Northern Ireland', 'Grn', '#8DC63F', 'Green NI', 'Greens NI', 'NI Greens', 'Green Party NI', 'Green Party in Northern Ireland', 'Green Party of Northern Ireland'),
  party('People Before Profit', 'PBP', '#E91D50', 'People Before Profit Alliance'),
  party('Aontú', 'Aon', '#44532A'),
  party('PUP', 'PUP', '#2B45A2', 'Progressive Unionist', 'Progressive Unionists'),

  // Smaller and former parties
  party('UKIP', 'UKIP', '#70147A', 'UK Independence', 'UK Independence Party'),
  party('Workers Party', 'WPB', '#780021', 'WPB', 'Workers', 'Workers Party of Britain', 'Workers Party GB'),
  party('TUSC', 'TUSC', '#EC008C', 'Trade Unionist and Socialist Coalition', 'Trade Unionist and Socialist'),
  party('SDP', 'SDP', '#D25469', 'Social Democratic', 'Social Democrats'),
  party('Liberal', 'Lib', '#E77500', 'Liberals'),
  party('Co-operative', 'Coop', '#3F1D70', 'Co-op', 'Co-operative Party'),
  party('Yorkshire', 'York', '#00AEEF', 'Yorkshire Party'),
  party("Women's Equality", 'WEP', '#432360'),
  party('Animal Welfare', 'AWP', '#EE3263'),
  party('Christian Peoples Alliance', 'CPA', '#6142A3', "Christian People's Alliance"),
  party('Communist', 'CPB', '#F93822', 'Communist Party of Britain', 'Communists'),
  party('Aspire', 'Asp', '#EC0400'),
  party('Respect', 'Resp', '#46801C'),
  party('Change UK', 'CHUK', '#222221', 'The Independent Group for Change', 'Independent Group for Change'),
  party('Reclaim', 'Recl', '#C03F31'),
  party('Rejoin EU', 'REU', '#003399'),
  party('Advance UK', 'Adv', '#2B3478', 'Advance'),
  party('British National Party', 'BNP', '#2E3B74', 'BNP'),
  party('Britain First', 'BF', '#3F5787'),
  party('Speaker', 'Spkr', '#000000', 'The Speaker', 'Speaker seeking re-election'),
];

const byName = new Map<string, Party>();
for (const one of parties) for (const name of [one.name, ...one.also]) byName.set(tidyName(name), one);

// Everyday words, which are only a party when written with "Party". "Yorkshire" may just be a place.
const needsParty = new Set(['yorkshire', 'workers', 'your', 'womens equality', 'animal welfare']);

/** Finds a British or Northern Irish party from the way somebody typed its name, such as "Lib Dems" or "labour party". */
export function findParty(typed: string): Party | undefined {
  const name = tidyName(typed);
  return needsParty.has(name) && !/\bparty\b/i.test(typed) ? undefined : byName.get(name);
}
