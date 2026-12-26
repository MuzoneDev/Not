import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'
import { AppShell } from '#/components/app-shell'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { fetchSession } from '#/lib/auth'
import { queryKeys } from '#/lib/query-keys'

export const Route = createFileRoute('/_app')({
	head: () => ({
		meta: [
			{
				name: 'robots',
				content: 'noindex, nofollow',
			},
		],
	}),
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: AppLayout,
})

function AppLayout() {
	const navigate = useNavigate()
	const href = useRouterState({ select: (state) => state.location.href })
	const sessionQuery = useQuery({
		queryKey: queryKeys.auth.session(),
		queryFn: fetchSession,
		retry: false,
	})

	useEffect(() => {
		if (!sessionQuery.isLoading && !sessionQuery.isError && sessionQuery.data === null) {
			void navigate({
				to: '/',
				search: href && href !== '/' ? { next: href } : {},
			})
		}
	}, [sessionQuery.isLoading, sessionQuery.isError, sessionQuery.data, navigate, href])

	if (sessionQuery.isLoading) {
		return <PageSkeleton />
	}

	if (sessionQuery.isError) {
		return (
			<RouteErrorFallback error={sessionQuery.error} reset={() => void sessionQuery.refetch()} backTo="/" />
		)
	}

	if (!sessionQuery.data) {
		return <PageSkeleton />
	}

	return (
		<AppShell user={sessionQuery.data.user}>
			<Outlet />
		</AppShell>
	)
}
