import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

const TITLES = {
  welcome: { src: '/welcome-title.png', width: 521, height: 81, text: 'أهلًا بعودتك إلى مكتبتي' },
  maktabati: { src: '/maktabati-title.png', width: 198, height: 75, text: 'مكتبتي' },
  wishlist: { src: '/wishlist-title.png', width: 299, height: 67, text: 'قائمة الأمنيات' },
  stats: { src: '/stats-title.png', width: 225, height: 75, text: 'إحصائياتي' },
} as const

type CalligraphyTitleProps = {
  name: keyof typeof TITLES
  as?: 'h1' | 'h2'
  id?: string
  className?: string
}

export function CalligraphyTitle({ name, as: Tag = 'h1', id, className }: CalligraphyTitleProps) {
  const { src, width, height, text } = TITLES[name]
  const style: CSSProperties = {
    aspectRatio: `${width} / ${height}`,
    maskImage: `url(${src})`,
    WebkitMaskImage: `url(${src})`,
    maskSize: 'contain',
    WebkitMaskSize: 'contain',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
    maskPosition: 'center',
    WebkitMaskPosition: 'center',
  }

  return (
    <Tag id={id} className={cn('m-0', className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="block h-full bg-primary" style={style} />
    </Tag>
  )
}
