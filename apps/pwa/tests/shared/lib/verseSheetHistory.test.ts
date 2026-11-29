import { afterEach, describe, it, expect, vi } from 'vitest'
import {
  createVerseSheetScrollRule,
  isClosingVerseSheet,
  openVerseSheetState,
} from '@/shared/lib/verseSheetHistory'

const CHAPTER = '/scriptures/bofm/1-ne/3'

function at(
  pathname: string,
  { key, openedFrom, search = '' }: { key?: string; openedFrom?: string; search?: string },
) {
  return {
    pathname,
    href: pathname + search,
    state: {
      ...(key ? { __TSR_key: key } : {}),
      ...(openedFrom ? { mannaVerseSheet: true as const, mannaVerseSheetFrom: openedFrom } : {}),
    },
  }
}

const beforeOpen = at(CHAPTER, { key: 'k0' })
const sheetOpen = at(CHAPTER, { key: 'k1', openedFrom: 'k0', search: '?comment=7' })

describe('openVerseSheetState', () => {
  it('今のエントリのキーを印に持たせる', () => {
    expect(openVerseSheetState({ __TSR_key: 'k0' })).toMatchObject({
      mannaVerseSheet: true,
      mannaVerseSheetFrom: 'k0',
    })
  })

  it('キーの無い履歴（ブラウザの pushState で積まれたもの）では URL で代える', () => {
    window.history.replaceState(null, '', `${CHAPTER}?compose=1`)
    expect(openVerseSheetState({})).toMatchObject({
      mannaVerseSheetFrom: `${CHAPTER}?compose=1`,
    })
  })
})

describe('isClosingVerseSheet', () => {
  it('印のあるエントリから、開く前のエントリそのものへ戻るのは閉じる操作', () => {
    expect(isClosingVerseSheet(sheetOpen, beforeOpen)).toBe(true)
  })

  it('範囲外の ?comment= が付いた章から開いたときも、閉じる操作として扱う', () => {
    const outOfRange = at(CHAPTER, { key: 'k0', search: '?comment=999' })
    expect(isClosingVerseSheet(sheetOpen, outOfRange)).toBe(true)
  })

  it('キーの無い履歴から開いたときは、URL で照合する', () => {
    const composer = at(CHAPTER, { search: '?compose=1' })
    const opened = at(CHAPTER, { key: 'k1', openedFrom: `${CHAPTER}?compose=1` })
    expect(isClosingVerseSheet(opened, composer)).toBe(true)
  })

  it('開く前とは別のエントリへ移る遷移は閉じる操作ではない', () => {
    expect(isClosingVerseSheet(sheetOpen, at('/scriptures/bofm/1-ne/4', { key: 'k2' }))).toBe(false)
    // 同じ章を前に訪れたエントリまで、複数まとめて戻る（history.go(-3) など）
    expect(isClosingVerseSheet(sheetOpen, at(CHAPTER, { key: 'k-3' }))).toBe(false)
    // シートを開いたまま同じ章の別の状態へ push する（選択モードなど）
    expect(isClosingVerseSheet(sheetOpen, at(CHAPTER, { key: 'k2', search: '?mode=select' }))).toBe(
      false,
    )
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
