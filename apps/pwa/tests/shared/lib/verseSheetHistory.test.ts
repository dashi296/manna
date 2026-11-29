import { afterEach, describe, it, expect, vi } from 'vitest'
import {
  createVerseSheetScrollRule,
  isClosingVerseSheet,
  openVerseSheetState,
} from '@/shared/lib/verseSheetHistory'

const CHAPTER = '/scriptures/bofm/1-ne/3'

function at(
  pathname: string,
  { key, origin, openedFrom }: { key?: string; origin?: string; openedFrom?: string },
) {
  return {
    pathname,
    href: pathname,
    state: {
      ...(key ? { __TSR_key: key } : {}),
      ...(origin ? { mannaVerseSheetOrigin: origin } : {}),
      ...(openedFrom ? { mannaVerseSheet: true as const, mannaVerseSheetFrom: openedFrom } : {}),
    },
  }
}

const beforeOpen = at(CHAPTER, { key: 'k0', origin: 'o1' })
const sheetOpen = at(CHAPTER, { key: 'k1', openedFrom: 'o1' })

describe('openVerseSheetState', () => {
  it('開く前のエントリに ID を書き込み、シートにも同じ ID を持たせる', () => {
    window.history.replaceState({ __TSR_key: 'k0', other: 1 }, '', CHAPTER)
    const state = openVerseSheetState({ __TSR_key: 'k0' })
    expect(state.mannaVerseSheet).toBe(true)
    expect(state.mannaVerseSheetFrom).toBeTruthy()
    // 既存の state は残したまま、同じ ID を書き込む
    expect(window.history.state).toMatchObject({
      __TSR_key: 'k0',
      other: 1,
      mannaVerseSheetOrigin: state.mannaVerseSheetFrom,
    })
  })

  it('開くたびに別の ID になる', () => {
    const a = openVerseSheetState({})
    const b = openVerseSheetState({})
    expect(a.mannaVerseSheetFrom).not.toBe(b.mannaVerseSheetFrom)
  })
})

describe('isClosingVerseSheet', () => {
  it('印のあるエントリから、開く前のエントリそのものへ戻るのは閉じる操作', () => {
    expect(isClosingVerseSheet(sheetOpen, beforeOpen)).toBe(true)
  })

  it('ルーターのキーが無い履歴から開いたときも、ID で照合する', () => {
    expect(isClosingVerseSheet(sheetOpen, at(CHAPTER, { origin: 'o1' }))).toBe(true)
  })

  it('ID を持たない古い形式の印（この変更より前に積まれた履歴）では、閉じる操作とみなさない', () => {
    const legacy = { pathname: CHAPTER, href: CHAPTER, state: { mannaVerseSheet: true as const } }
    expect(isClosingVerseSheet(legacy, at(CHAPTER, {}))).toBe(false)
  })

  it('開く前とは別のエントリへ移る遷移は閉じる操作ではない', () => {
    expect(isClosingVerseSheet(sheetOpen, at('/scriptures/bofm/1-ne/4', { key: 'k2' }))).toBe(false)
    // 同じ章 URL の別のエントリ（キーの無い履歴を含む）へ、複数まとめて戻る
    expect(isClosingVerseSheet(sheetOpen, at(CHAPTER, { key: 'k-3' }))).toBe(false)
    expect(isClosingVerseSheet(sheetOpen, at(CHAPTER, {}))).toBe(false)
    // 以前に別のシートを開いたエントリ
    expect(isClosingVerseSheet(sheetOpen, at(CHAPTER, { origin: 'o0' }))).toBe(false)
    expect(isClosingVerseSheet(beforeOpen, sheetOpen)).toBe(false)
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
    expect(rule.shouldRestore({ location: at(CHAPTER, { key: 'k9' }) })).toBe(true)
  })

  it('それ以外の遷移では、いつもどおり復元する', () => {
    const { rule, router } = setup()
    const next = at('/scriptures/bofm/1-ne/4', { key: 'k2' })
    router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: next })
    expect(rule.shouldRestore({ location: next })).toBe(true)
    router.emit('onBeforeLoad', { toLocation: beforeOpen })
    expect(rule.shouldRestore({ location: beforeOpen })).toBe(true)
  })

  it('閉じる遷移の途中で別の遷移が始まったら、その遷移は復元する', () => {
    const { rule, router } = setup()
    const next = at('/scriptures/bofm/1-ne/4', { key: 'k2' })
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
      const next = at('/scriptures/bofm/1-ne/4', { key: 'k2' })
      router.emit('onBeforeLoad', { fromLocation: sheetOpen, toLocation: next })
      router.emit('onRendered', { fromLocation: sheetOpen, toLocation: next })
      expect(scrolled).not.toHaveBeenCalled()
    } finally {
      document.removeEventListener('scroll', scrolled)
    }
  })
})
