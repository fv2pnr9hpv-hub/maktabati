'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArchiveRestore, Download, LogOut, Plus, ScanBarcode, Search, Upload, X } from 'lucide-react'
import { downloadBooksCsv } from '@/lib/export'
import { bookCount } from '@/lib/book-count'
import { shareBooks } from '@/lib/share-books'
import { batchBooks, createBackup, downloadBackup, type Backup } from '@/lib/backup'
import {
  addBook as saveBook,
  applyReadYears as saveReadYears,
  deleteBook as saveDeleteBook,
  deleteBooks as saveDeleteBooks,
  getBooks,
  importBooks as saveImportedBooks,
  moveToLibrary as saveMoveToLibrary,
  restoreBooks,
  updateBook as saveUpdateBook,
  updateBooks as saveUpdateBooks,
} from '@/app/actions/books'
import { getReadingGoals, saveReadingGoal } from '@/app/actions/goals'
import { markBackupDone } from '@/app/actions/settings'
import { BackupSheet } from '@/components/backup-sheet'
import { BackupReminder } from '@/components/backup-reminder'
import { AiScanContext } from '@/components/ai-scan-context'
import { isBackupDue } from '@/lib/backup-reminder'
import { DeleteBookSheet } from '@/components/delete-book-sheet'
import { BulkEditSheet } from '@/components/bulk-edit-sheet'
import { BookDetailsSheet } from '@/components/book-details-sheet'
import { fetchImportedCovers, type CoverRequest } from '@/app/actions/covers'
import type { ImportedBook, ReadYearUpdate } from '@/lib/goodreads'

const COVER_BATCH = 6
import { authClient } from '@/lib/auth-client'
import { AddBookSheet, type AddBookDraft } from '@/components/add-book-sheet'
import { GoodreadsImportSheet } from '@/components/goodreads-import-sheet'
import { BottomNav, type Tab } from '@/components/bottom-nav'
import { LibraryTab } from '@/components/library-tab'
import { ScanSheet } from '@/components/scan-sheet'
import { SearchResults } from '@/components/search-results'
import { StatsTab } from '@/components/stats-tab'
import { WishlistTab } from '@/components/wishlist-tab'
import { collectGenres, type Book, type ReadingGoal } from '@/lib/books'

const SAVE_ERROR = 'تعذّر الحفظ، حاول مرة أخرى'

export function LibraryApp({
  initialBooks,
  initialGoals,
  initialLastBackupAt,
  userName,
  canAiScan,
}: {
  initialBooks: Book[]
  initialGoals: ReadingGoal[]
  initialLastBackupAt: string | null
  userName: string
  canAiScan: boolean
}) {
  const router = useRouter()
  const [books, setBooks] = useState<Book[]>(initialBooks)
  const [bulkEditing, setBulkEditing] = useState<Book[] | null>(null)
  const [tab, setTab] = useState<Tab>('library')
  const [query, setQuery] = useState('')
  const [scanOpen, setScanOpen] = useState(false)
  const [draft, setDraft] = useState<AddBookDraft | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [coversLoading, setCoversLoading] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const [backupBusy, setBackupBusy] = useState<'download' | 'restore' | null>(null)
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(initialLastBackupAt)
  const [reminderHidden, setReminderHidden] = useState(false)
  const backupDue = books.length > 0 && isBackupDue(lastBackupAt)
  const [pendingDelete, setPendingDelete] = useState<Book | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = books.find((b) => b.id === selectedId) ?? null

  const library = books.filter((b) => b.shelf === 'library')
  const wishlist = books.filter((b) => b.shelf === 'wishlist')

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const moveToLibrary = async (id: string) => {
    const moved = books.find((b) => b.id === id)
    if (!moved) return
    setBooks((prev) => prev.map((b) => (b.id === id ? { ...b, shelf: 'library', status: 'owned' } : b)))
    try {
      await saveMoveToLibrary(id)
      setToast(`تم نقل «${moved.title}» إلى مكتبتك`)
    } catch {
      setBooks((prev) => prev.map((b) => (b.id === id ? moved : b)))
      setToast(SAVE_ERROR)
    }
  }

  const deleteBook = async (id: string) => {
    const index = books.findIndex((b) => b.id === id)
    const removed = books[index]
    setPendingDelete(null)
    if (!removed || id.startsWith('temp-')) return
    setBooks((prev) => prev.filter((b) => b.id !== id))
    try {
      await saveDeleteBook(id)
      setToast(`تم حذف «${removed.title}»`)
    } catch {
      setBooks((prev) => {
        const next = [...prev]
        next.splice(Math.min(index, next.length), 0, removed)
        return next
      })
      setToast('تعذّر الحذف، حاول مرة أخرى')
    }
  }

  const deleteManyBooks = async (ids: string[]) => {
    const targets = new Set(ids.filter((id) => !id.startsWith('temp-')))
    if (targets.size === 0) return
    const snapshot = books
    setBooks((prev) => prev.filter((b) => !targets.has(b.id)))
    try {
      const deleted = new Set(await saveDeleteBooks([...targets]))
      if (deleted.size < targets.size) {
        setBooks((prev) => [...snapshot.filter((b) => targets.has(b.id) && !deleted.has(b.id)), ...prev])
      }
      setToast(`تم حذف ${bookCount(deleted.size, 'oblique')}`)
    } catch {
      setBooks(snapshot)
      setToast('تعذّر الحذف، حاول مرة أخرى')
    }
  }

  const shareSelectedBooks = async (selection: Book[]) => {
    if (selection.length === 0) return
    const result = await shareBooks(selection)
    if (result === 'copied') setToast('تم نسخ القائمة، الصقها حيث تريد')
    else if (result === 'failed') setToast('تعذّرت المشاركة')
  }

  const updateBook = async (id: string, changes: Omit<Book, 'id'>) => {
    const previous = books.find((b) => b.id === id)
    if (!previous || id.startsWith('temp-')) return
    setSelectedId(null)
    setBooks((prev) => prev.map((b) => (b.id === id ? { ...changes, id } : b)))
    try {
      const saved = await saveUpdateBook(id, changes)
      setBooks((prev) => prev.map((b) => (b.id === id ? saved : b)))
      setToast('تم حفظ التعديلات')
    } catch {
      setBooks((prev) => prev.map((b) => (b.id === id ? previous : b)))
      setToast(SAVE_ERROR)
    }
  }

  const updateManyBooks = async (edited: Book[]) => {
    const targets = edited.filter((b) => !b.id.startsWith('temp-'))
    setBulkEditing(null)
    if (targets.length === 0) return
    const snapshot = books
    const byId = new Map(targets.map((b) => [b.id, b]))
    setBooks((prev) => prev.map((b) => (byId.has(b.id) ? { ...byId.get(b.id)!, coverUrl: b.coverUrl } : b)))
    try {
      const saved = await saveUpdateBooks(targets.map(({ id, ...input }) => ({ id, input })))
      const savedById = new Map(saved.map((b) => [b.id, b]))
      setBooks((prev) => prev.map((b) => savedById.get(b.id) ?? b))
      setToast(`تم حفظ تعديلات ${bookCount(saved.length, 'oblique')}`)
    } catch {
      setBooks(snapshot)
      setToast(SAVE_ERROR)
    }
  }

  const requestDelete = (book: Book) => {
    setSelectedId(null)
    setPendingDelete(book)
  }

  const addBook = async (book: Omit<Book, 'id'>) => {
    const tempId = `temp-${crypto.randomUUID()}`
    setBooks((prev) => [{ ...book, id: tempId }, ...prev])
    setDraft(null)
    setQuery('')
    setTab(book.shelf === 'library' ? 'library' : 'wishlist')
    try {
      const saved = await saveBook(book)
      setBooks((prev) => prev.map((b) => (b.id === tempId ? saved : b)))
      setToast(book.shelf === 'library' ? 'أُضيف الكتاب إلى مكتبتك' : 'أُضيف الكتاب إلى الأمنيات')
    } catch {
      setBooks((prev) => prev.filter((b) => b.id !== tempId))
      setToast(SAVE_ERROR)
    }
  }

  const addBooks = async (list: Omit<Book, 'id'>[]) => {
    if (list.length === 0) return
    const shelf = list[0].shelf
    setDraft(null)
    setQuery('')
    setTab(shelf === 'library' ? 'library' : 'wishlist')
    try {
      const saved = await saveImportedBooks(list)
      setBooks((prev) => [...saved, ...prev])
      setToast(`تمت إضافة ${bookCount(saved.length, 'oblique')} إلى ${shelf === 'library' ? 'مكتبتك' : 'الأمنيات'}`)
    } catch {
      setToast(SAVE_ERROR)
    }
  }

  const loadImportedCovers = async (requests: CoverRequest[]) => {
    if (requests.length === 0) return
    setCoversLoading(true)
    let found = 0
    for (let i = 0; i < requests.length; i += COVER_BATCH) {
      try {
        const covers = await fetchImportedCovers(requests.slice(i, i + COVER_BATCH))
        if (covers.length === 0) continue
        found += covers.length
        const byId = new Map(covers.map((c) => [c.id, c.coverUrl]))
        setBooks((prev) => prev.map((b) => (byId.has(b.id) ? { ...b, coverUrl: byId.get(b.id) } : b)))
      } catch {
        continue
      }
    }
    setCoversLoading(false)
    const missing = requests.length - found
    setToast(
      found === 0
        ? 'لم يُعثر على أغلفة لهذه الكتب'
        : missing > 0
          ? `تم جلب ${found} غلاف، وتعذّر العثور على ${missing}`
          : `تم جلب ${found} غلاف`,
    )
  }

  const fetchMissingCovers = () => {
    if (coversLoading) return
    void loadImportedCovers(books.filter((b) => !b.coverUrl && !b.id.startsWith('temp-')).map((b) => ({ id: b.id })))
  }

  const importBooks = async (imported: ImportedBook[], readYearUpdates: ReadYearUpdate[]) => {
    setImportOpen(false)
    setQuery('')
    setTab('library')
    try {
      const updated = readYearUpdates.length > 0 ? await saveReadYears(readYearUpdates) : []
      if (updated.length > 0) {
        const byId = new Map(updated.map((b) => [b.id, b]))
        setBooks((prev) => prev.map((b) => byId.get(b.id) ?? b))
      }
      if (imported.length === 0) {
        setToast(`تمت إضافة سنة القراءة إلى ${bookCount(updated.length, 'oblique')}`)
        return
      }
      const saved = await saveImportedBooks(imported)
      setBooks((prev) => [...saved, ...prev])
      setToast(
        updated.length > 0
          ? `تم استيراد ${bookCount(saved.length, 'oblique')} وتحديث سنة القراءة لـ ${bookCount(updated.length, 'oblique')}، جارٍ جلب الأغلفة…`
          : `تم استيراد ${bookCount(saved.length, 'oblique')} من Goodreads، جارٍ جلب الأغلفة…`,
      )
      void loadImportedCovers(saved.map((b, i) => ({ id: b.id, goodreadsId: imported[i]?.goodreadsId })))
    } catch {
      setToast(SAVE_ERROR)
    }
  }

  const signOut = async () => {
    await authClient.signOut()
    router.push('/sign-in')
    router.refresh()
  }

  const exportBooks = () => {
    const saved = books.filter((b) => !b.id.startsWith('temp-'))
    downloadBooksCsv(saved)
    setToast(`تم تصدير ${bookCount(saved.length, 'oblique')} كملف CSV`)
  }

  const downloadBackupFile = async () => {
    setBackupBusy('download')
    try {
      const [savedBooks, goals] = await Promise.all([getBooks(), getReadingGoals()])
      downloadBackup(createBackup(savedBooks, goals))
      setToast(`تم حفظ نسخة احتياطية من ${bookCount(savedBooks.length, 'oblique')}`)
      markBackupDone()
        .then(setLastBackupAt)
        .catch(() => setLastBackupAt(new Date().toISOString()))
    } catch {
      setToast('تعذّر إنشاء النسخة الاحتياطية، حاول مرة أخرى')
    } finally {
      setBackupBusy(null)
    }
  }

  const restoreFromBackup = async (backup: Backup) => {
    setBackupBusy('restore')
    let restored = 0
    let skipped = 0
    let failed = false
    for (const batch of batchBooks(backup.books)) {
      try {
        const result = await restoreBooks(batch)
        restored += result.saved.length
        skipped += result.skipped
        if (result.saved.length > 0) setBooks((prev) => [...result.saved, ...prev])
      } catch {
        failed = true
      }
    }
    let goalsRestored = 0
    for (const goal of backup.goals) {
      try {
        await saveReadingGoal(goal)
        goalsRestored++
      } catch {
        continue
      }
    }
    setBackupBusy(null)
    setBackupOpen(false)
    setQuery('')
    setTab('library')
    router.refresh()
    if (failed && restored === 0) {
      setToast('تعذّرت الاستعادة، حاول مرة أخرى')
      return
    }
    const parts = [`تمت استعادة ${bookCount(restored, 'oblique')}`]
    if (skipped > 0) parts.push(`وتخطي ${skipped} موجود`)
    if (goalsRestored > 0) parts.push(`و${goalsRestored} هدف قراءة`)
    setToast(failed ? `${parts.join(' ')}، وتعذّر جزء منها` : parts.join(' '))
  }

  const closeBackup = useCallback(() => setBackupOpen(false), [])
  const closeDraft = useCallback(() => setDraft(null), [])
  const closeImport = useCallback(() => setImportOpen(false), [])
  const closeScan = useCallback(() => setScanOpen(false), [])
  const closeDelete = useCallback(() => setPendingDelete(null), [])
  const closeDetails = useCallback(() => setSelectedId(null), [])

  return (
    <AiScanContext value={canAiScan}>
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-20 flex flex-col gap-3 bg-background/95 px-4 pt-5 pb-3 backdrop-blur">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">
              {'مساء الخير، '}
              {userName || 'أيها القارئ'}
            </p>
            <h1 className="sr-only">مكتبتي</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-xs font-medium shadow-sm ring-1 ring-border transition-colors hover:bg-secondary"
            >
              <Download className="size-3.5" aria-hidden="true" />
              استيراد
              <span className="sr-only">من Goodreads</span>
            </button>
            <button
              type="button"
              onClick={exportBooks}
              disabled={books.length === 0}
              className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-xs font-medium shadow-sm ring-1 ring-border transition-colors hover:bg-secondary disabled:opacity-50"
            >
              <Upload className="size-3.5" aria-hidden="true" />
              تصدير
              <span className="sr-only">كل الكتب كملف CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="relative flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <ArchiveRestore className="size-3.5" aria-hidden="true" />
              {backupDue && (
                <span className="absolute top-0.5 end-0.5 size-2 rounded-full bg-primary ring-2 ring-background" aria-hidden="true" />
              )}
              <span className="sr-only">{backupDue ? 'النسخ الاحتياطي، حان وقت نسخة جديدة' : 'النسخ الاحتياطي'}</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <LogOut className="size-3.5 rtl:rotate-180" aria-hidden="true" />
              <span className="sr-only">تسجيل الخروج</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <form role="search" onSubmit={(e) => e.preventDefault()} className="relative flex-1">
            <label htmlFor="book-search" className="sr-only">
              ابحث بالعنوان أو المؤلف أو دار النشر أو ISBN
            </label>
            <input
              id="book-search"
              type="search"
              dir="rtl"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالعنوان، المؤلف، دار النشر أو ISBN"
              className="h-12 w-full rounded-2xl bg-card pr-4 pl-11 text-right text-[15px] shadow-sm ring-1 ring-border outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring [&::-webkit-search-cancel-button]:hidden"
            />
            {!query && (
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute left-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
              >
                <X className="size-4" aria-hidden="true" />
                <span className="sr-only">مسح البحث</span>
              </button>
            )}
          </form>
          <button
            type="button"
            onClick={() => setScanOpen(true)}
            className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm transition-transform active:scale-95"
          >
            <ScanBarcode className="size-5" aria-hidden="true" />
            <span className="sr-only">مسح باركود الكتاب</span>
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pt-2 pb-32">
        {backupDue && !reminderHidden && (
          <BackupReminder
            lastBackupAt={lastBackupAt}
            onBackup={() => setBackupOpen(true)}
            onDismiss={() => setReminderHidden(true)}
          />
        )}
        {query.trim() ? (
          <SearchResults
            query={query}
            books={books}
            onAddToWishlist={(title) => setDraft({ shelf: 'wishlist', title })}
            onOpen={(b) => setSelectedId(b.id)}
          />
        ) : tab === 'library' ? (
          <LibraryTab
          books={library}
  onOpen={(b) => setSelectedId(b.id)}
  onDeleteMany={deleteManyBooks}
  onShare={shareSelectedBooks}
  onEditMany={setBulkEditing}
        />
        ) : tab === 'wishlist' ? (
          <WishlistTab
            books={wishlist}
            onMove={moveToLibrary}
            onOpen={(b) => setSelectedId(b.id)}
            onDelete={setPendingDelete}
            onDeleteMany={deleteManyBooks}
            onShare={shareSelectedBooks}
          />
        ) : (
          <StatsTab library={library} wishlistCount={wishlist.length} initialGoals={initialGoals} />
        )}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 mx-auto flex max-w-md justify-end px-4 pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={() => setDraft({ shelf: tab === 'wishlist' ? 'wishlist' : 'library' })}
          className="pointer-events-auto flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform hover:scale-105 active:scale-95"
        >
          <Plus className="size-6" aria-hidden="true" strokeWidth={2.25} />
          <span className="sr-only">إضافة كتاب جديد</span>
        </button>
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-40 z-40 mx-auto flex max-w-md justify-center px-4">
        {toast && (
          <p className="rounded-full bg-foreground px-4 py-2 text-sm text-background shadow-lg animate-in fade-in slide-in-from-bottom-2">
            {toast}
          </p>
        )}
      </div>

      <BottomNav
        active={tab}
        onChange={(t) => {
          setTab(t)
          setQuery('')
        }}
        wishlistCount={wishlist.length}
      />

      <ScanSheet
        open={scanOpen}
        onClose={closeScan}
        books={books}
        onAddToWishlist={(isbn) => setDraft({ shelf: 'wishlist', isbn })}
      />
      <AddBookSheet draft={draft} genres={collectGenres(books)} onClose={closeDraft} onAdd={addBook} onAddMany={addBooks} />
      <GoodreadsImportSheet
        open={importOpen}
        onClose={closeImport}
        books={books}
        onImport={importBooks}
        coversLoading={coversLoading}
        onFetchMissingCovers={fetchMissingCovers}
      />
      <BackupSheet
        open={backupOpen}
        onClose={closeBackup}
        books={books}
        busy={backupBusy}
        lastBackupAt={lastBackupAt}
        onDownload={downloadBackupFile}
        onRestore={restoreFromBackup}
      />
      <BulkEditSheet
        books={bulkEditing}
        genres={collectGenres(books)}
        onClose={() => setBulkEditing(null)}
        onSave={updateManyBooks}
      />
      <DeleteBookSheet book={pendingDelete} onClose={closeDelete} onConfirm={deleteBook} />
      <BookDetailsSheet
        book={selected}
        genres={collectGenres(books)}
        onClose={closeDetails}
        onSave={updateBook}
        onDelete={requestDelete}
      />
    </div>
    </AiScanContext>
  )
}
