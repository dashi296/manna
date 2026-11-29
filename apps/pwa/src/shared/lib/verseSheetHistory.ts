// 節シートを開いたときに積む履歴エントリの印。戻る操作で閉じてよいかを、エントリ自身に持たせて判定する
declare module '@tanstack/react-router' {
  interface HistoryState {
    mannaVerseSheet?: true
  }
}

export type VerseSheetHistoryState = { mannaVerseSheet?: true }
export const VERSE_SHEET_MARKER: VerseSheetHistoryState = { mannaVerseSheet: true }

type Location = {
  pathname: string
  href: string
  search: object
  state: VerseSheetHistoryState & { __TSR_key?: string }
}

// 印のあるエントリから、印も ?comment= も無い同じページへ戻るのが、シートを閉じる操作
export function isClosingVerseSheet(from: Location, to: Location) {
  return (
    !!from.state.mannaVerseSheet &&
    !to.state.mannaVerseSheet &&
    from.pathname === to.pathname &&
    !('comment' in to.search)
  )
}

// router-core の既定の保存キーと同じ。__TSR_key は router-core が付ける名前なので変えられない
// oxlint-disable-next-line eslint/no-underscore-dangle
const keyOf = (location: Location) => location.state.__TSR_key ?? location.href

type RouterEvents = {
  subscribe: (
    type: 'onBeforeLoad' | 'onRendered',
    fn: (event: { fromLocation?: Location; toLocation: Location }) => void,
  ) => unknown
}

// シートを閉じたときにルーターのスクロール復元に任せると、開く前の位置（章の先頭など）へ戻り、
// 読んでいた節を見失う（#212）。閉じる遷移だけ復元を止め、今の位置をその履歴の位置として記録させる
export function createVerseSheetScrollRule() {
  let closingKey: string | undefined
  return {
    shouldRestore: ({ location }: { location: Location }) =>
      closingKey === undefined || keyOf(location) !== closingKey,
    attach(router: RouterEvents) {
      router.subscribe('onBeforeLoad', ({ fromLocation, toLocation }) => {
        closingKey =
          fromLocation && isClosingVerseSheet(fromLocation, toLocation)
            ? keyOf(toLocation)
            : undefined
      })
      // ルーター自身の購読（作成時に登録）より後に走る。ルーターは復元を止めた遷移で追跡を空にするので、
      // スクロールしないまま次へ移ると古い位置が残る。scroll を投げて今の位置を追跡させる
      router.subscribe('onRendered', ({ toLocation }) => {
        if (closingKey === undefined || keyOf(toLocation) !== closingKey) return
        closingKey = undefined
        document.dispatchEvent(new Event('scroll'))
      })
    },
  }
}
