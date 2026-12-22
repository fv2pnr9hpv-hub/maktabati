import Image from 'next/image'
import type { CSSProperties } from 'react'
import { SENTENCE_WORDS, SPLASH_EXIT_MS, WORD_MASK_HEIGHT } from '@/lib/loader-sentence'

export function SplashArt({ animated = true }: { animated?: boolean }) {
  return (
    <div
      className={`relative w-full max-w-xs mix-blend-multiply sm:max-w-sm ${animated ? 'loader-splash' : ''}`}
    >
      <Image
        src="/loader/splash-base.webp"
        alt=""
        aria-hidden="true"
        width={1484}
        height={1111}
        priority
        className="h-auto w-full"
      />
      <Image
        src="/loader/phone-hand.webp"
        alt=""
        aria-hidden="true"
        width={262}
        height={342}
        priority
        className="loader-phone-hand absolute h-auto"
      />
    </div>
  )
}

export function SplashSentence({ typing = true }: { typing?: boolean }) {
  return (
    <p className="flex flex-nowrap items-center justify-center gap-x-1 py-1">
      <span className="sr-only">كل الطرق تؤدي إلى المكتبة</span>
      {SENTENCE_WORDS.map((word) => (
        <span
          key={word.file}
          data-loader-word
          aria-hidden="true"
          className={`loader-word block h-8 shrink-0 bg-primary sm:h-12 ${typing ? 'loader-word-typing' : ''}`}
          style={
            {
              aspectRatio: `${word.width} / ${WORD_MASK_HEIGHT}`,
              '--word-mask': `url(/loader/${word.file}.png)`,
              ...(typing && {
                '--word-steps': word.letters,
                animationDelay: `${word.delay}ms`,
                animationDuration: `${word.duration}ms`,
              }),
            } as CSSProperties
          }
        />
      ))}
    </p>
  )
}

export function SplashScreen() {
  return (
    <div
      id="splash-screen"
      role="status"
      aria-live="polite"
      className="splash-overlay fixed inset-0 z-[100] flex flex-col items-center justify-center gap-8 bg-background px-6"
      style={{ '--splash-exit-delay': `${SPLASH_EXIT_MS}ms` } as CSSProperties}
    >
      <SplashArt />
      <SplashSentence />
    </div>
  )
}
