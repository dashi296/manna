import { createRouter as createTanStackRouter, type ParsedLocation } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { createQueryClient } from './shared/lib/queryClient'
import { shouldRestoreScroll } from './shared/lib/scrollRestoration'
import { NotFoundPage } from './widgets/not-found'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const queryClient = createQueryClient()
  // 復元するかの判定は描画後に行き先だけを渡されるので、遷移元は読み込みの開始時に覚えておく
  let fromLocation: ParsedLocation | undefined

  const router = createTanStackRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: ({ location }) => shouldRestoreScroll(fromLocation, location),
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    // loader が notFound() を投げるルートはいくつもあるが、受け皿がどこにも無かった
    defaultNotFoundComponent: NotFoundPage,
  })

  router.subscribe('onBeforeLoad', (event) => {
    fromLocation = event.fromLocation
  })

  // SSR のデハイドレートと QueryClientProvider はこの中で張られるため、アプリ側では用意しない
  setupRouterSsrQueryIntegration({ router, queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
