import { Alert, AlertDescription, AlertTitle } from '@not/ui/components/alert'
import { Button } from '@not/ui/components/button'
import { Skeleton } from '@not/ui/components/skeleton'
import { Link } from '@tanstack/react-router'
import { AlertCircleIcon, CompassIcon, RefreshCwIcon } from 'lucide-react'
import { ApiError } from '#/lib/api-client'
import { WEB_STRINGS } from '#/lib/strings'
import { EmptyState } from './empty-state'

export function PageSkeleton() {
	return (
		<div className="flex flex-col gap-6 p-6">
			<div className="flex flex-col gap-2">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-4 w-72" />
			</div>
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				<Skeleton className="h-32 w-full" />
				<Skeleton className="h-32 w-full" />
				<Skeleton className="h-32 w-full" />
			</div>
		</div>
	)
}

interface NotFoundStateProps {
	backTo?: '/' | '/projects' | '/active' | '/notes'
	backLabel?: string
}

export function NotFoundState({ backTo = '/projects', backLabel }: NotFoundStateProps) {
	return (
		<div className="mx-auto flex max-w-lg flex-col items-center justify-center p-6">
			<EmptyState
				icon={<CompassIcon />}
				title={WEB_STRINGS.errors.notFoundTitle}
				description={WEB_STRINGS.errors.notFoundDescription}
				action={
					<Button render={<Link to={backTo} />} variant="outline">
						{backLabel ?? WEB_STRINGS.common.back}
					</Button>
				}
			/>
		</div>
	)
}

interface RouteErrorFallbackProps {
	error?: unknown
	reset?: () => void
	backTo?: '/' | '/projects' | '/active' | '/notes'
}

export function RouteErrorFallback({ error, reset, backTo = '/projects' }: RouteErrorFallbackProps) {
	if (error instanceof ApiError && error.status === 404) {
		return <NotFoundState backTo={backTo} />
	}

	const message =
		error instanceof Error && error.message.trim().length > 0
			? error.message
			: WEB_STRINGS.errors.genericDescription

	return (
		<div className="mx-auto flex max-w-lg flex-col gap-4 p-6">
			<Alert variant="destructive">
				<AlertCircleIcon />
				<AlertTitle>{WEB_STRINGS.errors.genericTitle}</AlertTitle>
				<AlertDescription>{message}</AlertDescription>
			</Alert>
			{reset ? (
				<div>
					<Button variant="outline" onClick={reset}>
						<RefreshCwIcon />
						{WEB_STRINGS.common.retry}
					</Button>
				</div>
			) : null}
		</div>
	)
}
