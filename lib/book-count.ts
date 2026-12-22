type GrammaticalCase = 'nominative' | 'oblique'

export function bookNoun(n: number): string {
  const lastTwo = n % 100
  if (lastTwo >= 3 && lastTwo <= 10) return 'كتب'
  if (lastTwo >= 11) return 'كتابًا'
  return 'كتاب'
}

/** Arabic count phrase: كتاب واحد، كتابان/كتابين، ٣ كتب، ١١ كتابًا، ١٠٠ كتاب. Use `oblique` after verbs or prepositions (تم حذف، إلى، من). */
export function bookCount(n: number, grammaticalCase: GrammaticalCase = 'nominative'): string {
  if (n === 1) return 'كتاب واحد'
  if (n === 2) return grammaticalCase === 'nominative' ? 'كتابان' : 'كتابين'
  return `${n} ${bookNoun(n)}`
}
