// 節シートを開いたときに積む履歴エントリの印。戻る操作で閉じてよいかを、エントリ自身に持たせて判定する
declare module '@tanstack/react-router' {
  interface HistoryState {
    mannaVerseSheet?: true
    // 開く前のエントリのルーターのキー。閉じる遷移を「そのエントリへ戻る遷移」として照合する
    mannaVerseSheetFrom?: string
  }
}

type RouterState = { mannaVerseSheet?: true; mannaVerseSheetFrom?: string; __TSR_key?: string }

export type VerseSheetHistoryState = Pick<RouterState, 'mannaVerseSheet' | 'mannaVerseSheetFrom'>

type Location = { href: string; state: RouterState }

// __TSR_key は router-core が履歴の state に付ける名前なので変えられない
// oxlint-disable-next-line eslint/no-underscore-dangle
const routerKeyOf = (state: RouterState) => state.__TSR_key
// router-core の既定の保存キーと同じ
const keyOf = (location: Location) => routerKeyOf(location.state) ?? location.href

// シートを開く push の state。開く前のエントリのルーターのキーを持たせる。ブラウザの pushState で
// 積まれた履歴（投稿シート）にはキーが無いので照合せず、そこから開いたときは従来どおりルーターが位置を復元する
export function openVerseSheetState<T extends RouterState>(
  prev: T,
): Omit<T, keyof VerseSheetHistoryState> & VerseSheetHistoryState {
  // 前のエントリに残った照合用のキーは引き継がない。開く前でないエントリへ戻る遷移を、閉じる遷移と取り違える
  const { mannaVerseSheet: _marker, mannaVerseSheetFrom: _stale, ...rest } = prev
  const from = routerKeyOf(prev)
  return { ...rest, mannaVerseSheet: true, ...(from ? { mannaVerseSheetFrom: from } : {}) }
}

// シートを閉じる操作は、印のあるエントリから、開く前のエントリそのものへ戻る遷移。
// 履歴の番号・?comment=・URL では判定しない（番号の無い履歴、範囲外の ?comment=、複数まとめて戻る操作で外れる）
export function isClosingVerseSheet(from: Location, to: Location) {
  const opener = from.state.mannaVerseSheetFrom
  return !!from.state.mannaVerseSheet && opener !== undefined && opener === routerKeyOf(to.state)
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
