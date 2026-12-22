import { Bookmark, ChartPie, Library } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Tab = 'library' | 'wishlist' | 'stats'

const TABS: { id: Tab; label: string; icon: typeof Library }[] = [
  { id: 'library', label: 'مكتبتي', icon: Library },
  { id: 'wishlist', label: 'قائمة الأمنيات', icon: Bookmark },
  { id: 'stats', label: 'إحصائياتي', icon: ChartPie },
]

export function BottomNav({
  active,
  onChange,
  wishlistCount,
}: {
  active: Tab
  onChange: (tab: Tab) => void
  wishlistCount: number
}) {
  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = id === active
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onChange(id)}
                className={cn(
                  'relative flex w-full flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'relative flex h-8 w-14 items-center justify-center rounded-full transition-colors',
                    isActive && 'bg-accent',
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" strokeWidth={isActive ? 2.25 : 1.75} />
                  {id === 'wishlist' && wishlistCount > 0 && (
                    <span className="absolute -top-0.5 end-2 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground">
                      {wishlistCount}
                    </span>
                  )}
                </span>
                {label}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
