import { describe, it, expect } from 'vitest'
import { shouldRestoreScroll } from '@/shared/lib/scrollRestoration'

const at = (pathname: string, state: { mannaVerseSheet?: true } = {}) => ({ pathname, state })
const CHAPTER = '/scriptures/bofm/1-ne/3'

describe('shouldRestoreScroll', () => {
  it('節シートを開いた履歴から同じ章へ戻るとき（シートを閉じる）は、開く前の位置へ戻さない', () => {
    expect(shouldRestoreScroll(at(CHAPTER, { mannaVerseSheet: true }), at(CHAPTER))).toBe(false)
  })

  it('節シートを開いた履歴から別のページへ移るときは、いつもどおり扱う', () => {
    expect(
      shouldRestoreScroll(at(CHAPTER, { mannaVerseSheet: true }), at('/scriptures/bofm/1-ne/4')),
    ).toBe(true)
  })

  it('節シートと関係ない遷移では、いつもどおり扱う', () => {
    expect(shouldRestoreScroll(at('/'), at(CHAPTER))).toBe(true)
    expect(shouldRestoreScroll(at(CHAPTER), at(CHAPTER, { mannaVerseSheet: true }))).toBe(true)
  })

  it('最初の表示（遷移元が無い）では、いつもどおり扱う', () => {
    expect(shouldRestoreScroll(undefined, at(CHAPTER))).toBe(true)
  })
})
