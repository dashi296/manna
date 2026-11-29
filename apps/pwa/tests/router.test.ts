import { describe, it, expect, vi } from 'vitest'
import type { ParsedLocation } from '@tanstack/react-router'
import { getRouter } from '@/router'

const CHAPTER = '/scriptures/bofm/1-ne/3'
const location = (key: string, index: number, sheet = false) =>
  ({
    pathname: CHAPTER,
    href: sheet ? `${CHAPTER}?comment=7` : CHAPTER,
    search: sheet ? { comment: 7 } : {},
    state: {
      __TSR_key: key,
      __TSR_index: index,
      ...(sheet
        ? { mannaVerseSheet: true, mannaVerseSheetFrom: 'o1' }
        : { mannaVerseSheetOrigin: 'o1' }),
    },
  }) as unknown as ParsedLocation

describe('getRouter', () => {
  it('節シートを閉じる遷移では、ルーターのスクロール復元を止める（#212）', () => {
    const router = getRouter()
    const restore = router.options.scrollRestoration
    if (typeof restore !== 'function') throw new Error('scrollRestoration は関数のはず')
    const before = location('k0', 3)
    const open = location('k1', 4, true)

    router.emit({
      type: 'onBeforeLoad',
      fromLocation: open,
      toLocation: before,
      pathChanged: false,
      hrefChanged: true,
      hashChanged: false,
    })
    expect(restore({ location: before })).toBe(false)

    // ルーター自身の onRendered は latestLocation を見て復元する。戻り先にして、位置を動かさないことを確かめる
    router.latestLocation = before
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

    const scrolled = vi.fn()
    document.addEventListener('scroll', scrolled)
    try {
      router.emit({
        type: 'onRendered',
        fromLocation: open,
        toLocation: before,
        pathChanged: false,
        hrefChanged: true,
        hashChanged: false,
      })
      expect(scrolled).toHaveBeenCalled()
      expect(scrollTo).not.toHaveBeenCalled()
    } finally {
      document.removeEventListener('scroll', scrolled)
      scrollTo.mockRestore()
    }
  })

  it('今の位置を追跡させる scroll は、ルーター自身が追跡を空にした後に投げる', () => {
    // 先に投げると、ルーターの onRendered が追跡を空にして、閉じた位置が記録されない
    const router = getRouter()
    const order: string[] = []
    const original = router.options.scrollRestoration
    if (typeof original !== 'function') throw new Error('scrollRestoration は関数のはず')
    router.options.scrollRestoration = (opts) => {
      order.push('router')
      return original(opts)
    }
    const onScroll = () => order.push('scroll')
    document.addEventListener('scroll', onScroll)
    try {
      const before = location('k0', 3)
      const open = location('k1', 4, true)
      const event = {
        fromLocation: open,
        toLocation: before,
        pathChanged: false,
        hrefChanged: true,
        hashChanged: false,
      }
      router.emit({ type: 'onBeforeLoad', ...event })
      router.latestLocation = before
      router.emit({ type: 'onRendered', ...event })
      expect(order).toEqual(['router', 'scroll'])
    } finally {
      document.removeEventListener('scroll', onScroll)
    }
  })
})
