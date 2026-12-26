import { Alert, AlertDescription } from '@not/ui/components/alert'
import { Badge } from '@not/ui/components/badge'
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from '@not/ui/components/breadcrumb'
import { Button } from '@not/ui/components/button'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, Outlet, useRouterState } from '@tanstack/react-router'
import { ArchiveIcon } from 'lucide-react'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { notesApi, projectsApi } from '#/lib/api-client'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

export const Route = createFileRoute('/_app/projects/$projectId')({
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: ProjectLayout,
})

function ProjectLayout() {
	const { projectId } = Route.useParams()
	const pathname = useRouterState({ select: (state) => state.location.pathname })
	const isNotesTab = pathname.endsWith('/notes')

	const projectQuery = useQuery({
		queryKey: queryKeys.projects.detail(projectId),
		queryFn: () => projectsApi.get(projectId),
	})

	const notesQuery = useQuery({
		queryKey: queryKeys.notes.byProject(projectId),
		queryFn: () => notesApi.listByProject(projectId),
	})

	if (projectQuery.isLoading) {
		return <PageSkeleton />
	}

	if (projectQuery.isError) {
		return (
			<RouteErrorFallback
				error={projectQuery.error}
				reset={() => void projectQuery.refetch()}
				backTo="/projects"
			/>
		)
	}

	const project = projectQuery.data
	if (!project) {
		return <RouteErrorFallback backTo="/projects" />
	}

	const isReadOnly = project.archived_at !== null
	const noteCount = notesQuery.data?.items.length ?? 0

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
			<Breadcrumb>
				<BreadcrumbList>
					<BreadcrumbItem>
						<BreadcrumbLink render={<Link to="/projects" />}>{WEB_STRINGS.nav.projects}</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbItem>
						<BreadcrumbPage>
							{project.icon ? `${project.icon} ` : null}
							{project.name}
						</BreadcrumbPage>
					</BreadcrumbItem>
				</BreadcrumbList>
			</Breadcrumb>

			<div className="flex flex-wrap items-center justify-between gap-4">
				<div className="flex flex-wrap items-center gap-2">
					<h1 className="text-2xl font-semibold tracking-tight text-foreground">
						{project.icon ? `${project.icon} ` : null}
						{project.name}
					</h1>
					{project.is_inbox ? <Badge variant="soft">{WEB_STRINGS.projects.generalBadge}</Badge> : null}
					{isReadOnly ? (
						<Badge variant="outline">
							<ArchiveIcon />
							{WEB_STRINGS.projects.archivedBadge}
						</Badge>
					) : null}
				</div>

				<nav className="flex items-center gap-2">
					<Button
						variant={!isNotesTab ? 'default' : 'outline'}
						size="sm"
						render={<Link to="/projects/$projectId" params={{ projectId }} />}
					>
						{WEB_STRINGS.board.boardTab}
					</Button>
					<Button
						variant={isNotesTab ? 'default' : 'outline'}
						size="sm"
						render={<Link to="/projects/$projectId/notes" params={{ projectId }} />}
					>
						{WEB_STRINGS.board.notesTab} ({noteCount})
					</Button>
				</nav>
			</div>

			{isReadOnly ? (
				<Alert>
					<ArchiveIcon />
					<AlertDescription>{WEB_STRINGS.projects.archivedBanner}</AlertDescription>
				</Alert>
			) : null}

			<Outlet />
		</div>
	)
}
