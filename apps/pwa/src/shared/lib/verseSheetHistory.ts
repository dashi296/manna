// 節シートを開いたときに積む履歴エントリの印。戻る操作で閉じてよいかを、エントリ自身に持たせて判定する
declare module '@tanstack/react-router' {
  interface HistoryState {
    mannaVerseSheet?: true
    // 開く前のエントリのキー。閉じる遷移を「そのエントリへ戻る遷移」として照合する
    mannaVerseSheetFrom?: string
  }
}

type RouterState = { mannaVerseSheet?: true; mannaVerseSheetFrom?: string; __TSR_key?: string }

export type VerseSheetHistoryState = Pick<RouterState, 'mannaVerseSheet' | 'mannaVerseSheetFrom'>

type Location = { href: string; state: RouterState }

// __TSR_key は router-core が履歴の state に付ける名前なので変えられない。router-core の既定の保存キーと同じ
// oxlint-disable-next-line eslint/no-underscore-dangle
const keyOf = (location: Location) => location.state.__TSR_key ?? location.href

// シートを開く push の state。今のエントリ（開く前）のキーを印に持たせる。
// ブラウザの pushState で積まれた履歴（投稿シート）にはキーが無いので、URL で代える
export function openVerseSheetState<T extends RouterState>(prev: T): T & VerseSheetHistoryState {
  const here = { href: window.location.pathname + window.location.search, state: prev }
  return { ...prev, mannaVerseSheet: true, mannaVerseSheetFrom: keyOf(here) }
}

// シートを閉じる操作は、印のあるエントリから、開く前のエントリそのものへ戻る遷移。
// 履歴の番号や ?comment= では判定しない（番号の無い履歴、範囲外の ?comment=、複数まとめて戻る操作で外れる）
export function isClosingVerseSheet(from: Location, to: Location) {
  return !!from.state.mannaVerseSheet && from.state.mannaVerseSheetFrom === keyOf(to)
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
