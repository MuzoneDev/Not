import { Button } from '@not/ui/components/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@not/ui/components/card'
import { Input } from '@not/ui/components/input'
import { toast } from '@not/ui/components/sonner'
import { ToggleGroup, ToggleGroupItem } from '@not/ui/components/toggle-group'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeftIcon, ArrowRightIcon, SearchIcon, ZapIcon } from 'lucide-react'
import { useMemo } from 'react'
import { EmptyState } from '#/components/empty-state'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { AgentBadge, StatusBadge } from '#/components/status-badge'
import { tasksApi } from '#/lib/api-client'
import type { ActiveTask, TaskStatus } from '#/lib/api-types'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

type ActorFilter = 'all' | 'human' | 'agent'

interface ActiveSearch {
	q?: string
	actor?: ActorFilter
}

function parseActorFilter(value: unknown): ActorFilter | undefined {
	if (value === 'all' || value === 'human' || value === 'agent') {
		return value
	}
	return undefined
}

export const Route = createFileRoute('/_app/active')({
	validateSearch: (search: Record<string, unknown>): ActiveSearch => ({
		q: typeof search.q === 'string' && search.q.length > 0 ? search.q : undefined,
		actor: parseActorFilter(search.actor),
	}),
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: ActiveTasksPage,
})

function ActiveTasksPage() {
	const navigate = useNavigate({ from: '/active' })
	const { q, actor } = Route.useSearch()
	const queryClient = useQueryClient()

	const search = q ?? ''
	const actorFilter: ActorFilter = actor ?? 'all'

	const activeQuery = useQuery({
		queryKey: queryKeys.tasks.active(),
		queryFn: () => tasksApi.listActive(),
	})

	function updateSearchParams(next: ActiveSearch) {
		void navigate({
			search: (previous) => ({
				...previous,
				...next,
				q: next.q === '' ? undefined : (next.q ?? previous.q),
			}),
			replace: true,
		})
	}

	const statusMutation = useMutation({
		mutationFn: ({ task, status }: { task: ActiveTask; status: TaskStatus }) =>
			tasksApi.update(task.id, {
				expected_version: task.version,
				status,
			}),
		onSuccess: (updated, variables) => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byProject(variables.task.project_id) })
			const previousStatus = variables.task.status
			toast.success(WEB_STRINGS.board.taskUpdatedToast, {
				duration: 5000,
				action: {
					label: WEB_STRINGS.common.undo,
					onClick: () => {
						void tasksApi
							.update(updated.id, { expected_version: updated.version, status: previousStatus })
							.then(() => {
								void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
								void queryClient.invalidateQueries({
									queryKey: queryKeys.tasks.byProject(variables.task.project_id),
								})
							})
					},
				},
			})
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const groupedTasks = useMemo(() => {
		const items = activeQuery.data?.items ?? []
		const query = search.trim().toLowerCase()
		const filtered = items.filter((task) => {
			if (actorFilter !== 'all' && task.created_by !== actorFilter) {
				return false
			}
			if (
				query.length > 0 &&
				!task.title.toLowerCase().includes(query) &&
				!task.project_name.toLowerCase().includes(query)
			) {
				return false
			}
			return true
		})

		const groups = new Map<string, { projectName: string; projectIcon: string | null; tasks: ActiveTask[] }>()
		for (const task of filtered) {
			const existing = groups.get(task.project_id)
			if (existing) {
				existing.tasks.push(task)
			} else {
				groups.set(task.project_id, {
					projectName: task.project_name,
					projectIcon: task.project_icon,
					tasks: [task],
				})
			}
		}
		return Array.from(groups.entries())
	}, [activeQuery.data?.items, search, actorFilter])

	if (activeQuery.isLoading) {
		return <PageSkeleton />
	}

	if (activeQuery.isError) {
		return <RouteErrorFallback error={activeQuery.error} reset={() => void activeQuery.refetch()} />
	}

	return (
		<div className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
			<div className="flex flex-col gap-1">
				<h1 className="text-2xl font-semibold tracking-tight text-foreground">{WEB_STRINGS.active.title}</h1>
				<p className="text-sm text-muted-foreground">{WEB_STRINGS.active.subtitle}</p>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex w-full max-w-xs items-center gap-2">
					<SearchIcon className="size-4 shrink-0 text-muted-foreground" />
					<Input
						value={search}
						onChange={(event) => updateSearchParams({ q: event.target.value })}
						placeholder={WEB_STRINGS.active.searchPlaceholder}
					/>
				</div>

				<ToggleGroup
					value={[actorFilter]}
					onValueChange={(values) => {
						const next = parseActorFilter(values[0])
						if (next) {
							updateSearchParams({ actor: next === 'all' ? undefined : next })
						}
					}}
				>
					<ToggleGroupItem value="all">{WEB_STRINGS.common.all}</ToggleGroupItem>
					<ToggleGroupItem value="human">{WEB_STRINGS.common.human}</ToggleGroupItem>
					<ToggleGroupItem value="agent">{WEB_STRINGS.common.agent}</ToggleGroupItem>
				</ToggleGroup>
			</div>

			{groupedTasks.length === 0 ? (
				<EmptyState
					icon={<ZapIcon />}
					title={WEB_STRINGS.active.emptyTitle}
					description={WEB_STRINGS.active.emptyDescription}
				/>
			) : (
				<div className="flex flex-col gap-6">
					{groupedTasks.map(([projectId, group]) => (
						<section key={projectId} className="flex flex-col gap-3">
							<Link
								to="/projects/$projectId"
								params={{ projectId }}
								className="text-sm font-semibold text-foreground hover:underline"
							>
								{group.projectIcon ? `${group.projectIcon} ` : null}
								{group.projectName}
							</Link>
							<div className="flex flex-col gap-3">
								{group.tasks.map((task) => (
									<Card key={task.id}>
										<CardHeader>
											<div className="flex flex-wrap items-start justify-between gap-2">
												<CardTitle>
													<Link to="/tasks/$taskId" params={{ taskId: task.id }} className="hover:underline">
														{task.title}
													</Link>
												</CardTitle>
												<div className="flex items-center gap-1">
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label={WEB_STRINGS.board.moveBack}
														disabled={statusMutation.isPending}
														onClick={() => statusMutation.mutate({ task, status: 'todo' })}
													>
														<ArrowLeftIcon />
													</Button>
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label={WEB_STRINGS.board.moveForward}
														disabled={statusMutation.isPending}
														onClick={() => statusMutation.mutate({ task, status: 'done' })}
													>
														<ArrowRightIcon />
													</Button>
												</div>
											</div>
											{task.description ? <CardDescription>{task.description}</CardDescription> : null}
										</CardHeader>
										<CardContent>
											<div className="flex flex-wrap items-center gap-2">
												<StatusBadge status={task.status} />
												<AgentBadge createdBy={task.created_by} label={task.created_by_label} />
											</div>
										</CardContent>
									</Card>
								))}
							</div>
						</section>
					))}
				</div>
			)}
		</div>
	)
}
