export const TYPING_START_MS = 700
export const KEY_MS = 100
export const WORD_GAP_MS = 200
export const SPLASH_HOLD_MS = 900

const WORDS = [
  { file: 'kul', width: 385, letters: 2 },
  { file: 'alturuq', width: 471, letters: 6 },
  { file: 'tuaddi', width: 412, letters: 4 },
  { file: 'ila', width: 281, letters: 3 },
  { file: 'almaktaba', width: 554, letters: 7 },
] as const

export const WORD_MASK_HEIGHT = 246

export type ScheduledWord = (typeof WORDS)[number] & { delay: number; duration: number }

export const SENTENCE_WORDS: ScheduledWord[] = WORDS.reduce<ScheduledWord[]>((list, word) => {
  const previous = list.at(-1)
  const delay = previous ? previous.delay + previous.duration + WORD_GAP_MS : TYPING_START_MS
  list.push({ ...word, delay, duration: word.letters * KEY_MS })
  return list
}, [])

const lastWord = SENTENCE_WORDS[SENTENCE_WORDS.length - 1]
export const SENTENCE_END_MS = lastWord.delay + lastWord.duration
export const SPLASH_EXIT_MS = SENTENCE_END_MS + SPLASH_HOLD_MS
