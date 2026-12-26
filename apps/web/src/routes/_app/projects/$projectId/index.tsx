import { Button } from '@not/ui/components/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@not/ui/components/card'
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { toast } from '@not/ui/components/sonner'
import { Textarea } from '@not/ui/components/textarea'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeftIcon, ArrowRightIcon, PlusIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ResponsiveOverlay } from '#/components/responsive-overlay'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { AgentBadge, StatusBadge } from '#/components/status-badge'
import { projectsApi, tasksApi } from '#/lib/api-client'
import type { Task, TaskStatus } from '#/lib/api-types'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

const STATUS_COLUMNS: TaskStatus[] = ['todo', 'doing', 'done']

function getPreviousStatus(status: TaskStatus): TaskStatus | null {
	if (status === 'doing') {
		return 'todo'
	}
	if (status === 'done') {
		return 'doing'
	}
	return null
}

function getNextStatus(status: TaskStatus): TaskStatus | null {
	if (status === 'todo') {
		return 'doing'
	}
	if (status === 'doing') {
		return 'done'
	}
	return null
}

function getColumnTitle(status: TaskStatus): string {
	if (status === 'doing') {
		return WEB_STRINGS.board.doing
	}
	if (status === 'done') {
		return WEB_STRINGS.board.done
	}
	return WEB_STRINGS.board.todo
}

export const Route = createFileRoute('/_app/projects/$projectId/')({
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: ProjectBoardPage,
})

function ProjectBoardPage() {
	const { projectId } = Route.useParams()
	const queryClient = useQueryClient()
	const [addTaskOpen, setAddTaskOpen] = useState(false)
	const [newTaskTitle, setNewTaskTitle] = useState('')
	const [newTaskDescription, setNewTaskDescription] = useState('')

	const projectQuery = useQuery({
		queryKey: queryKeys.projects.detail(projectId),
		queryFn: () => projectsApi.get(projectId),
	})

	const tasksQuery = useQuery({
		queryKey: queryKeys.tasks.byProject(projectId),
		queryFn: () => tasksApi.listByProject(projectId),
	})

	const createTaskMutation = useMutation({
		mutationFn: () =>
			tasksApi.create(projectId, {
				title: newTaskTitle.trim(),
				description: newTaskDescription.trim(),
				status: 'todo',
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byProject(projectId) })
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
			toast.success(WEB_STRINGS.board.taskCreatedToast)
			setNewTaskTitle('')
			setNewTaskDescription('')
			setAddTaskOpen(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const moveTaskMutation = useMutation({
		mutationFn: ({ task, status }: { task: Task; status: TaskStatus }) =>
			tasksApi.update(task.id, {
				expected_version: task.version,
				status,
			}),
		onSuccess: (updated, variables) => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byProject(projectId) })
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
			const previousStatus = variables.task.status
			toast.success(WEB_STRINGS.board.taskUpdatedToast, {
				duration: 5000,
				action: {
					label: WEB_STRINGS.common.undo,
					onClick: () => {
						void tasksApi
							.update(updated.id, { expected_version: updated.version, status: previousStatus })
							.then(() => {
								void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byProject(projectId) })
								void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
							})
					},
				},
			})
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const tasksByStatus = useMemo(() => {
		const map: Record<TaskStatus, Task[]> = { todo: [], doing: [], done: [] }
		for (const task of tasksQuery.data?.items ?? []) {
			map[task.status].push(task)
		}
		return map
	}, [tasksQuery.data?.items])

	if (tasksQuery.isLoading) {
		return <PageSkeleton />
	}

	if (tasksQuery.isError) {
		return <RouteErrorFallback error={tasksQuery.error} reset={() => void tasksQuery.refetch()} />
	}

	const isReadOnly = projectQuery.data?.archived_at !== null

	return (
		<div className="flex flex-col gap-4">
			<div className="flex justify-end">
				<Button disabled={isReadOnly} onClick={() => setAddTaskOpen(true)}>
					<PlusIcon />
					{WEB_STRINGS.board.addTask}
				</Button>
			</div>

			<div className="grid gap-4 lg:grid-cols-3">
				{STATUS_COLUMNS.map((columnStatus) => {
					const columnTasks = tasksByStatus[columnStatus]
					return (
						<section key={columnStatus} className="flex flex-col gap-3 rounded-xl bg-muted/50 p-3">
							<div className="flex items-center justify-between px-1">
								<StatusBadge status={columnStatus} />
								<span className="text-xs font-medium text-muted-foreground">{columnTasks.length}</span>
							</div>

							{columnTasks.length === 0 ? (
								<p className="px-1 py-6 text-center text-xs text-muted-foreground">
									{WEB_STRINGS.board.emptyColumn}
								</p>
							) : (
								<div className="flex flex-col gap-3">
									{columnTasks.map((task) => {
										const previous = getPreviousStatus(task.status)
										const next = getNextStatus(task.status)
										return (
											<Card key={task.id}>
												<CardHeader>
													<CardTitle>
														<Link
															to="/tasks/$taskId"
															params={{ taskId: task.id }}
															className="hover:underline"
														>
															{task.title}
														</Link>
													</CardTitle>
													{task.description ? <CardDescription>{task.description}</CardDescription> : null}
												</CardHeader>
												<CardContent>
													<div className="flex items-center justify-between gap-2">
														<AgentBadge createdBy={task.created_by} label={task.created_by_label} />
														<div className="ml-auto flex items-center gap-1">
															{previous ? (
																<Button
																	variant="ghost"
																	size="icon-xs"
																	aria-label={`${WEB_STRINGS.board.moveBack} to ${getColumnTitle(previous)}`}
																	disabled={isReadOnly || moveTaskMutation.isPending}
																	onClick={() => moveTaskMutation.mutate({ task, status: previous })}
																>
																	<ArrowLeftIcon />
																</Button>
															) : null}
															{next ? (
																<Button
																	variant="ghost"
																	size="icon-xs"
																	aria-label={`${WEB_STRINGS.board.moveForward} to ${getColumnTitle(next)}`}
																	disabled={isReadOnly || moveTaskMutation.isPending}
																	onClick={() => moveTaskMutation.mutate({ task, status: next })}
																>
																	<ArrowRightIcon />
																</Button>
															) : null}
														</div>
													</div>
												</CardContent>
											</Card>
										)
									})}
								</div>
							)}
						</section>
					)
				})}
			</div>

			<ResponsiveOverlay open={addTaskOpen} onOpenChange={setAddTaskOpen} title={WEB_STRINGS.board.addTask}>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (!newTaskTitle.trim()) {
							return
						}
						createTaskMutation.mutate()
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="board-task-title">{WEB_STRINGS.board.titleLabel}</Label>
						<Input
							id="board-task-title"
							value={newTaskTitle}
							onChange={(event) => setNewTaskTitle(event.target.value)}
							placeholder={WEB_STRINGS.board.taskTitlePlaceholder}
							required
						/>
					</div>
					<div className="flex flex-col gap-2">
						<Label htmlFor="board-task-description">{WEB_STRINGS.board.descriptionLabel}</Label>
						<Textarea
							id="board-task-description"
							value={newTaskDescription}
							onChange={(event) => setNewTaskDescription(event.target.value)}
							placeholder={WEB_STRINGS.board.taskDescriptionPlaceholder}
							rows={3}
						/>
					</div>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => setAddTaskOpen(false)}>
							{WEB_STRINGS.common.cancel}
						</Button>
						<Button type="submit" disabled={createTaskMutation.isPending || !newTaskTitle.trim()}>
							{WEB_STRINGS.common.create}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>
		</div>
	)
}
