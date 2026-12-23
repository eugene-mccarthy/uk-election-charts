/** The same key for every way of typing a name: "The Labour Party (hold)" and "LABOUR" both give "labour". */
export function tidyName(typed: string): string {
  const plain = typed.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/['’.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return plain.replace(/^the /, '').replace(/ party$/, '') || typed.trim().toLowerCase();
}
