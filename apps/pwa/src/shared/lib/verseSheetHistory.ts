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
  state: VerseSheetHistoryState & { __TSR_key?: string; __TSR_index?: number }
}

// __TSR_key / __TSR_index は router-core が履歴の state に付ける名前なので変えられない
// oxlint-disable-next-line eslint/no-underscore-dangle
const indexOf = (location: Location) => location.state.__TSR_index ?? 0
// router-core の既定の保存キーと同じ
// oxlint-disable-next-line eslint/no-underscore-dangle
const keyOf = (location: Location) => location.state.__TSR_key ?? location.href

// 印のあるエントリから、印の無い同じページのひとつ前のエントリへ戻るのが、シートを閉じる操作。
// 履歴の番号（push で 1 進み、replace では変わらない）で見る。?comment= の有無では判定しない
// （範囲外の ?comment= が付いた章から開くと戻り先に残る）。2 つ以上飛ぶのは閉じる操作ではない
export function isClosingVerseSheet(from: Location, to: Location) {
  return (
    !!from.state.mannaVerseSheet &&
    !to.state.mannaVerseSheet &&
    from.pathname === to.pathname &&
    indexOf(to) === indexOf(from) - 1
  )
}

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
