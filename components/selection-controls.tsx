'use client'

import { useState } from 'react'
import { Check, Pencil, Share2, Trash2, X } from 'lucide-react'
import type { Book } from '@/lib/books'
import { cn } from '@/lib/utils'

export function useBookSelection(books: Book[]) {
  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const selectable = books.filter((b) => !b.id.startsWith('temp-'))
  const selectedBooks = selectable.filter((b) => selectedIds.has(b.id))
  const allSelected = selectable.length > 0 && selectedBooks.length === selectable.length

  const exit = () => {
    setSelecting(false)
    setSelectedIds(new Set())
    setConfirmingDelete(false)
  }

  const toggle = (id: string) => {
    if (id.startsWith('temp-')) return
    setConfirmingDelete(false)
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    setConfirmingDelete(false)
    setSelectedIds(allSelected ? new Set() : new Set(selectable.map((b) => b.id)))
  }

  return {
    selecting,
    start: () => setSelecting(true),
    exit,
    toggle,
    toggleAll,
    isSelected: (id: string) => selectedIds.has(id),
    selectedBooks,
    selectableCount: selectable.length,
    allSelected,
    confirmingDelete,
    setConfirmingDelete,
  }
}

export type BookSelection = ReturnType<typeof useBookSelection>

export function SelectToggleButton({ selection }: { selection: BookSelection }) {
  if (selection.selectableCount === 0 && !selection.selecting) return null
  return (
    <button
      type="button"
      onClick={selection.selecting ? selection.exit : selection.start}
      className="rounded-full bg-card px-3 py-1 text-xs font-medium shadow-sm ring-1 ring-border transition-colors hover:bg-secondary"
    >
      {selection.selecting ? 'إلغاء' : 'تحديد'}
    </button>
  )
}

export function SelectAllRow({ selection }: { selection: BookSelection }) {
  const count = selection.selectedBooks.length
  return (
    <div className="flex items-center justify-between rounded-2xl bg-secondary px-3 py-2">
      <button
        type="button"
        onClick={selection.toggleAll}
        aria-pressed={selection.allSelected}
        className="flex items-center gap-2 text-sm font-medium"
      >
        <SelectBox checked={selection.allSelected} />
        تحديد الكل
      </button>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {count > 0 ? `تم تحديد ${count}` : 'اختر الكتب'}
      </p>
    </div>
  )
}

export function SelectionActionBar({
  selection,
  onShare,
  onDeleteMany,
  onEdit,
  maxEdit,
}: {
  selection: BookSelection
  onShare: (books: Book[]) => void
  onDeleteMany: (ids: string[]) => Promise<void>
  onEdit?: (books: Book[]) => void
  maxEdit?: number
}) {
  if (!selection.selecting) return null
  const count = selection.selectedBooks.length
  const tooManyToEdit = maxEdit !== undefined && count > maxEdit

  const deleteSelected = async () => {
    if (!selection.confirmingDelete) {
      selection.setConfirmingDelete(true)
      return
    }
    const ids = selection.selectedBooks.map((b) => b.id)
    selection.exit()
    await onDeleteMany(ids)
  }

  return (
    <div className="fixed inset-x-0 bottom-20 z-40 mx-auto flex max-w-md flex-col gap-1 px-4 pb-[env(safe-area-inset-bottom)]">
      {onEdit && tooManyToEdit && (
        <p role="status" className="self-center rounded-full bg-foreground px-3 py-1 text-xs text-background shadow">
          {`يمكن تعديل ${maxEdit} كتاباً كحدّ أقصى في المرة الواحدة`}
        </p>
      )}
      <div className="flex w-full items-center gap-2 rounded-2xl bg-card p-2 shadow-lg ring-1 ring-border">
        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(selection.selectedBooks)}
            disabled={count === 0 || tooManyToEdit}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-secondary text-sm font-semibold text-foreground transition-colors hover:bg-secondary/70 disabled:opacity-40"
          >
            <Pencil className="size-4" aria-hidden="true" />
            تعديل{count > 0 ? ` (${count})` : ''}
          </button>
        )}
        <button
          type="button"
          onClick={() => onShare(selection.selectedBooks)}
          disabled={count === 0}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Share2 className="size-4" aria-hidden="true" />
          مشاركة{count > 0 ? ` (${count})` : ''}
        </button>
        <button
          type="button"
          onClick={deleteSelected}
          disabled={count === 0}
          className={cn(
            'flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-40',
            selection.confirmingDelete
              ? 'bg-destructive text-primary-foreground'
              : 'bg-secondary text-destructive hover:bg-destructive/10',
          )}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {selection.confirmingDelete ? `تأكيد حذف ${count}` : `حذف${count > 0 ? ` (${count})` : ''}`}
        </button>
        <button
          type="button"
          onClick={selection.exit}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary"
        >
          <X className="size-4" aria-hidden="true" />
          <span className="sr-only">إنهاء التحديد</span>
        </button>
      </div>
    </div>
  )
}

export function SelectBox({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-md ring-1 transition-colors',
        checked ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card ring-border',
        className,
      )}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  )
}
