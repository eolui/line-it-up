/** Picks the word form for a count; Russian needs three forms, the others two. */
export function pluralizer<K extends Intl.LDMLPluralRule>(
  locale: string
): (n: number, forms: Record<K, string> & { other: string }) => string {
  const rules = new Intl.PluralRules(locale)
  return (n, forms) => (forms as Partial<Record<string, string>>)[rules.select(n)] ?? forms.other
}
