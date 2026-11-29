import { describe, it, expect, vi } from 'vitest'
import type { ParsedLocation } from '@tanstack/react-router'
import { getRouter } from '@/router'

const CHAPTER = '/scriptures/bofm/1-ne/3'
const location = (key: string, extra: { sheet?: boolean; comment?: number } = {}) =>
  ({
    pathname: CHAPTER,
    href: extra.comment ? `${CHAPTER}?comment=${extra.comment}` : CHAPTER,
    search: extra.comment ? { comment: extra.comment } : {},
    state: { __TSR_key: key, ...(extra.sheet ? { mannaVerseSheet: true } : {}) },
  }) as unknown as ParsedLocation

describe('getRouter', () => {
  it('節シートを閉じる遷移では、ルーターのスクロール復元を止める（#212）', () => {
    const router = getRouter()
    const restore = router.options.scrollRestoration
    if (typeof restore !== 'function') throw new Error('scrollRestoration は関数のはず')
    const before = location('k0')
    const open = location('k1', { sheet: true, comment: 7 })

    router.emit({
      type: 'onBeforeLoad',
      fromLocation: open,
      toLocation: before,
      pathChanged: false,
      hrefChanged: true,
      hashChanged: false,
    })
    expect(restore({ location: before })).toBe(false)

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
    } finally {
      document.removeEventListener('scroll', scrolled)
    }
  })
})
