import { Toaster } from '@not/ui/components/sonner'
import { TooltipProvider } from '@not/ui/components/tooltip'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRootRoute, HeadContent, Scripts } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { useState } from 'react'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { WEB_STRINGS } from '#/lib/strings'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{
				charSet: 'utf-8',
			},
			{
				name: 'viewport',
				content: 'width=device-width, initial-scale=1',
			},
			{
				title: WEB_STRINGS.appName,
			},
			{
				name: 'description',
				content: WEB_STRINGS.appTagline,
			},
		],
		links: [
			{
				rel: 'icon',
				href: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E',
			},
			{
				rel: 'stylesheet',
				href: appCss,
			},
		],
	}),
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
	const [queryClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: {
						staleTime: 30_000,
						retry: 1,
					},
				},
			}),
	)

	return (
		<html lang="en">
			<head>
				<HeadContent />
			</head>
			<body>
				<QueryClientProvider client={queryClient}>
					<TooltipProvider>
						{children}
						<Toaster position="bottom-right" />
					</TooltipProvider>
				</QueryClientProvider>
				{import.meta.env.DEV ? (
					<TanStackDevtools
						config={{
							position: 'bottom-right',
						}}
						plugins={[
							{
								name: 'Tanstack Router',
								render: <TanStackRouterDevtoolsPanel />,
							},
						]}
					/>
				) : null}
				<Scripts />
			</body>
		</html>
	)
}
