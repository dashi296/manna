import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { createQueryClient } from './shared/lib/queryClient'
import { createVerseSheetScrollRule } from './shared/lib/verseSheetHistory'
import { NotFoundPage } from './widgets/not-found'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const queryClient = createQueryClient()
  const verseSheetScroll = createVerseSheetScrollRule()

  const router = createTanStackRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: verseSheetScroll.shouldRestore,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    // loader が notFound() を投げるルートはいくつもあるが、受け皿がどこにも無かった
    defaultNotFoundComponent: NotFoundPage,
  })

  verseSheetScroll.attach(router)

  // SSR のデハイドレートと QueryClientProvider はこの中で張られるため、アプリ側では用意しない
  setupRouterSsrQueryIntegration({ router, queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
