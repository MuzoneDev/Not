import { createFileRoute } from '@tanstack/react-router'
import { NotFoundState, PageSkeleton, RouteErrorFallback } from '#/components/route-states'

export const Route = createFileRoute('/$')({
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
	component: CatchAllNotFoundPage,
})

function CatchAllNotFoundPage() {
	return <NotFoundState backTo="/" />
}
