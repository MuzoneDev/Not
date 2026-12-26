import { Alert, AlertDescription } from '@not/ui/components/alert'
import { Button } from '@not/ui/components/button'
import { Card, CardContent, CardDescription, CardHeader } from '@not/ui/components/card'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AlertCircleIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { fetchSession, getSafeNextPath, startGoogleSignIn } from '#/lib/auth'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

interface LandingSearch {
	next?: string
}

export const Route = createFileRoute('/')({
	validateSearch: (search: Record<string, unknown>): LandingSearch => ({
		next: typeof search.next === 'string' ? search.next : undefined,
	}),
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: LandingSignInPage,
})

function LandingSignInPage() {
	const navigate = useNavigate()
	const { next } = Route.useSearch()
	const safeNext = getSafeNextPath(next, '/projects')
	const [isRedirecting, setIsRedirecting] = useState(false)
	const [errorMessage, setErrorMessage] = useState<string | null>(null)

	const sessionQuery = useQuery({
		queryKey: queryKeys.auth.session(),
		queryFn: fetchSession,
		retry: false,
	})

	useEffect(() => {
		if (sessionQuery.data?.user) {
			void navigate({ to: safeNext })
		}
	}, [sessionQuery.data?.user, navigate, safeNext])

	async function handleGoogleSignIn() {
		setErrorMessage(null)
		setIsRedirecting(true)
		try {
			await startGoogleSignIn(safeNext)
		} catch (error) {
			setErrorMessage(error instanceof Error ? error.message : WEB_STRINGS.auth.signInError)
			setIsRedirecting(false)
		}
	}

	if (sessionQuery.isLoading || sessionQuery.data?.user) {
		return <PageSkeleton />
	}

	return (
		<main className="flex min-h-screen items-center justify-center bg-background p-6">
			<Card className="w-full max-w-sm">
				<CardHeader>
					<h1 className="text-xl font-semibold tracking-tight text-foreground">
						{WEB_STRINGS.auth.signInTitle}
					</h1>
					<CardDescription>{WEB_STRINGS.auth.signInDescription}</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex flex-col gap-4">
						{errorMessage ? (
							<Alert variant="destructive">
								<AlertCircleIcon />
								<AlertDescription>{errorMessage}</AlertDescription>
							</Alert>
						) : null}
						<Button onClick={handleGoogleSignIn} disabled={isRedirecting}>
							{isRedirecting ? WEB_STRINGS.auth.signingIn : WEB_STRINGS.auth.continueWithGoogle}
						</Button>
					</div>
				</CardContent>
			</Card>
		</main>
	)
}
