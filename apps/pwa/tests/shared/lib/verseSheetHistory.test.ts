import { afterEach, describe, it, expect, vi } from 'vitest'
import { createVerseSheetScrollRule, isClosingVerseSheet } from '@/shared/lib/verseSheetHistory'

const CHAPTER = '/scriptures/bofm/1-ne/3'

function at(
  pathname: string,
  {
    key,
    index,
    sheet = false,
    search = '',
  }: { key: string; index: number; sheet?: boolean; search?: string },
) {
  return {
    pathname,
    href: pathname + search,
    state: {
      __TSR_key: key,
      __TSR_index: index,
      ...(sheet ? { mannaVerseSheet: true as const } : {}),
    },
  }
}

const beforeOpen = at(CHAPTER, { key: 'k0', index: 3 })
const sheetOpen = at(CHAPTER, { key: 'k1', index: 4, sheet: true, search: '?comment=7' })

describe('isClosingVerseSheet', () => {
  it('印のあるエントリから、印の無い同じページの前のエントリへ戻るのは閉じる操作', () => {
    expect(isClosingVerseSheet(sheetOpen, beforeOpen)).toBe(true)
  })

  it('範囲外の ?comment= が付いた章から開いたときも、閉じる操作として扱う', () => {
    const outOfRange = at(CHAPTER, { key: 'k0', index: 3, search: '?comment=999' })
    expect(isClosingVerseSheet(sheetOpen, outOfRange)).toBe(true)
  })

  it('別のページへ移る・印のあるエントリへ移る・前へ進む遷移は閉じる操作ではない', () => {
    expect(
      isClosingVerseSheet(sheetOpen, at('/scriptures/bofm/1-ne/4', { key: 'k2', index: 3 })),
    ).toBe(false)
    expect(isClosingVerseSheet(sheetOpen, at(CHAPTER, { key: 'k2', index: 3, sheet: true }))).toBe(
      false,
    )
    // シートを開いたまま同じ章の別の状態へ push する（選択モードなど）
    expect(
      isClosingVerseSheet(sheetOpen, at(CHAPTER, { key: 'k2', index: 5, search: '?mode=select' })),
    ).toBe(false)
    expect(isClosingVerseSheet(beforeOpen, sheetOpen)).toBe(false)
    // 同じ章を前に訪れたエントリまで、複数まとめて戻る（history.go(-3) など）
    expect(isClosingVerseSheet(sheetOpen, at(CHAPTER, { key: 'k-3', index: 1 }))).toBe(false)
  })
})

type Listener = (event: { fromLocation?: unknown; toLocation: unknown }) => void

function fakeRouter() {
  const listeners: Record<string, Listener[]> = {}
  return {
    subscribe: (type: string, fn: Listener) => {
      ;(listeners[type] ??= []).push(fn)
    },
    emit: (type: string, event: { fromLocation?: unknown; toLocation: unknown }) => {
      for (const fn of listeners[type] ?? []) fn(event)
    },
  }
}

describe('createVerseSheetScrollRule', () => {
  afterEach(() => vi.restoreAllMocks())

  function setup() {
    const rule = createVerseSheetScrollRule()
    const router = fakeRouter()
    rule.attach(router as never)
    return { rule, router }
  }

  it('シートを閉じる遷移では、戻った先の位置を復元しない', () => {
    const { rule, router } = setup()
    router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: beforeOpen })
    expect(rule.shouldRestore({ location: beforeOpen })).toBe(false)
  })

  it('閉じる遷移の行き先と違う場所を渡されたら、復元する', () => {
    const { rule, router } = setup()
    router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: beforeOpen })
    expect(rule.shouldRestore({ location: at(CHAPTER, { key: 'k9', index: 3 }) })).toBe(true)
  })

  it('それ以外の遷移では、いつもどおり復元する', () => {
    const { rule, router } = setup()
    const next = at('/scriptures/bofm/1-ne/4', { key: 'k2', index: 5 })
    router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: next })
    expect(rule.shouldRestore({ location: next })).toBe(true)
    router.emit('onBeforeLoad', { toLocation: beforeOpen })
    expect(rule.shouldRestore({ location: beforeOpen })).toBe(true)
  })

  it('閉じる遷移の途中で別の遷移が始まったら、その遷移は復元する', () => {
    const { rule, router } = setup()
    const next = at('/scriptures/bofm/1-ne/4', { key: 'k2', index: 5 })
    router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: beforeOpen })
    router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: next })
    expect(rule.shouldRestore({ location: next })).toBe(true)
  })

  it('閉じたら今の位置を追跡させ、次の遷移には持ち越さない', () => {
    const { rule, router } = setup()
    const scrolled = vi.fn()
    document.addEventListener('scroll', scrolled)
    try {
      router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: beforeOpen })
      router.emit('onRendered', { fromLocation: sheetOpen, toLocation: beforeOpen })
      expect(scrolled).toHaveBeenCalledTimes(1)
      expect(rule.shouldRestore({ location: beforeOpen })).toBe(true)
    } finally {
      document.removeEventListener('scroll', scrolled)
    }
  })

  it('閉じる遷移でなければ scroll を投げない', () => {
    const { router } = setup()
    const scrolled = vi.fn()
    document.addEventListener('scroll', scrolled)
    try {
      const next = at('/scriptures/bofm/1-ne/4', { key: 'k2', index: 5 })
      router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: next })
      router.emit('onRendered', { fromLocation: sheetOpen, toLocation: next })
      expect(scrolled).not.toHaveBeenCalled()
    } finally {
      document.removeEventListener('scroll', scrolled)
    }
  })
})
