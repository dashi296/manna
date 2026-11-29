type Location = { pathname: string; state: { mannaVerseSheet?: true } }

// 節シートを開いたときに積んだ履歴から同じページへ戻るのは、シートを閉じる操作。
// ルーターに任せると開く前の位置（章の先頭など）へ戻り、読んでいた節を見失う（#212）
export function shouldRestoreScroll(from: Location | undefined, to: Location) {
  return !(from?.state.mannaVerseSheet && from.pathname === to.pathname)
}
