import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from '@not/ui/components/breadcrumb'
import { Button } from '@not/ui/components/button'
import { Card, CardContent, CardHeader, CardTitle } from '@not/ui/components/card'
import { Checkbox } from '@not/ui/components/checkbox'
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { Progress } from '@not/ui/components/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@not/ui/components/select'
import { toast } from '@not/ui/components/sonner'
import { Textarea } from '@not/ui/components/textarea'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
	CopyIcon,
	FolderInputIcon,
	Link2Icon,
	NotebookTextIcon,
	PlusIcon,
	SaveIcon,
	Trash2Icon,
	Unlink2Icon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ConfirmDeleteDialog } from '#/components/confirm-delete-dialog'
import { ResponsiveOverlay } from '#/components/responsive-overlay'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { AgentBadge, StatusBadge } from '#/components/status-badge'
import { linksApi, notesApi, projectsApi, tasksApi } from '#/lib/api-client'
import type { Task, TaskNoteLink, TaskStatus } from '#/lib/api-types'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

export const Route = createFileRoute('/_app/tasks/$taskId')({
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: TaskDetailPage,
})

function TaskDetailPage() {
	const { taskId } = Route.useParams()
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const [title, setTitle] = useState('')
	const [description, setDescription] = useState('')
	const [status, setStatus] = useState<TaskStatus>('todo')
	const [isDirty, setIsDirty] = useState(false)
	const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
	const [deletingSubtask, setDeletingSubtask] = useState<Task | null>(null)
	const [deleteTaskOpen, setDeleteTaskOpen] = useState(false)
	const [moveOpen, setMoveOpen] = useState(false)
	const [targetProjectId, setTargetProjectId] = useState('')
	const [createNoteOpen, setCreateNoteOpen] = useState(false)
	const [newNoteTitle, setNewNoteTitle] = useState('')
	const [linkNoteId, setLinkNoteId] = useState('')
	const [sessionLinks, setSessionLinks] = useState<Record<string, TaskNoteLink>>({})
	const autosaveTimerRef = useRef<number | null>(null)

	const taskQuery = useQuery({
		queryKey: queryKeys.tasks.detail(taskId),
		queryFn: () => tasksApi.get(taskId),
	})

	const projectId = taskQuery.data?.project_id
	const projectQuery = useQuery({
		queryKey: queryKeys.projects.detail(projectId ?? ''),
		queryFn: () => projectsApi.get(projectId ?? ''),
		enabled: Boolean(projectId),
	})

	const projectsQuery = useQuery({
		queryKey: queryKeys.projects.list(false),
		queryFn: () => projectsApi.list({ includeArchived: false }),
	})

	const subtasksQuery = useQuery({
		queryKey: queryKeys.tasks.subtasks(taskId),
		queryFn: () => tasksApi.listSubtasks(projectId ?? '', taskId),
		enabled: Boolean(projectId),
	})

	const linkedNotesQuery = useQuery({
		queryKey: queryKeys.tasks.notes(taskId),
		queryFn: () => linksApi.listNotesForTask(taskId),
	})

	const projectNotesQuery = useQuery({
		queryKey: queryKeys.notes.byProject(projectId ?? ''),
		queryFn: () => notesApi.listByProject(projectId ?? ''),
		enabled: Boolean(projectId),
	})

	useEffect(() => {
		if (taskQuery.data && !isDirty) {
			setTitle(taskQuery.data.title)
			setDescription(taskQuery.data.description)
			setStatus(taskQuery.data.status)
		}
	}, [taskQuery.data, isDirty])

	useEffect(() => {
		return () => {
			if (autosaveTimerRef.current !== null) {
				window.clearTimeout(autosaveTimerRef.current)
			}
		}
	}, [])

	const moveCandidates = useMemo(
		() =>
			(projectsQuery.data?.items ?? []).filter(
				(project) => project.archived_at === null && project.id !== projectId,
			),
		[projectsQuery.data?.items, projectId],
	)

	const linkedNotes = linkedNotesQuery.data?.items ?? []
	const linkedNoteIds = useMemo(() => new Set(linkedNotes.map((note) => note.id)), [linkedNotes])
	const linkableNotes = useMemo(
		() => (projectNotesQuery.data?.items ?? []).filter((note) => !linkedNoteIds.has(note.id)),
		[projectNotesQuery.data?.items, linkedNoteIds],
	)

	const subtasks = subtasksQuery.data?.items ?? []
	const completedSubtasks = subtasks.filter((item) => item.status === 'done').length
	const subtaskProgress = subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0

	const updateMutation = useMutation({
		mutationFn: async (overrides?: { status?: TaskStatus }) => {
			const current = taskQuery.data
			if (!current) {
				return null
			}
			return tasksApi.update(current.id, {
				expected_version: current.version,
				title: title.trim() || current.title,
				description,
				status: overrides?.status ?? status,
			})
		},
		onSuccess: (updated) => {
			if (updated) {
				queryClient.setQueryData(queryKeys.tasks.detail(taskId), updated)
				void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byProject(updated.project_id) })
				void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
				setIsDirty(false)
				toast.success(WEB_STRINGS.board.taskUpdatedToast)
			}
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	function scheduleAutosave() {
		if (autosaveTimerRef.current !== null) {
			window.clearTimeout(autosaveTimerRef.current)
		}
		autosaveTimerRef.current = window.setTimeout(() => {
			updateMutation.mutate(undefined)
		}, 700)
	}

	const createSubtaskMutation = useMutation({
		mutationFn: async () => {
			if (!projectId) {
				return null
			}
			return tasksApi.create(projectId, {
				title: newSubtaskTitle.trim(),
				parent_id: taskId,
				status: 'todo',
			})
		},
		onSuccess: () => {
			setNewSubtaskTitle('')
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.subtasks(taskId) })
			toast.success(WEB_STRINGS.board.subtaskAddedToast)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const toggleSubtaskMutation = useMutation({
		mutationFn: (subtask: Task) =>
			tasksApi.update(subtask.id, {
				expected_version: subtask.version,
				status: subtask.status === 'done' ? 'todo' : 'done',
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.subtasks(taskId) })
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const deleteSubtaskMutation = useMutation({
		mutationFn: (subtask: Task) => tasksApi.remove(subtask.id, subtask.version),
		onSuccess: () => {
			setDeletingSubtask(null)
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.subtasks(taskId) })
			toast.success(WEB_STRINGS.board.subtaskDeletedToast)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const createNoteFromTaskMutation = useMutation({
		mutationFn: () =>
			linksApi.createNoteFromTask(taskId, {
				title: newNoteTitle.trim(),
				body_markdown: '',
			}),
		onSuccess: (result) => {
			setSessionLinks((prev) => ({ ...prev, [result.note.id]: result.link }))
			setNewNoteTitle('')
			setCreateNoteOpen(false)
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.notes(taskId) })
			void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all() })
			toast.success(WEB_STRINGS.notes.createdToast)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const linkExistingNoteMutation = useMutation({
		mutationFn: (noteId: string) => linksApi.create(taskId, noteId),
		onSuccess: (link) => {
			setSessionLinks((prev) => ({ ...prev, [link.note_id]: link }))
			setLinkNoteId('')
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.notes(taskId) })
			toast.success(WEB_STRINGS.board.noteLinkedToast)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const unlinkNoteMutation = useMutation({
		mutationFn: (link: TaskNoteLink) => linksApi.remove(link.id, link.version),
		onSuccess: (_data, link) => {
			setSessionLinks((prev) => {
				const next = { ...prev }
				delete next[link.note_id]
				return next
			})
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.notes(taskId) })
			toast.success(WEB_STRINGS.board.noteUnlinkedToast)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const moveTaskMutation = useMutation({
		mutationFn: async () => {
			const current = taskQuery.data
			if (!current || !targetProjectId) {
				return null
			}
			return tasksApi.move(current.id, {
				expected_version: current.version,
				target_project_id: targetProjectId,
			})
		},
		onSuccess: (moved) => {
			if (moved) {
				setMoveOpen(false)
				setTargetProjectId('')
				queryClient.setQueryData(queryKeys.tasks.detail(taskId), moved)
				void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() })
				void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.notes(taskId) })
				toast.success(WEB_STRINGS.board.taskMovedToast)
			}
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const duplicateMutation = useMutation({
		mutationFn: async () => {
			const current = taskQuery.data
			if (!current) {
				return null
			}
			return tasksApi.duplicate(current.id)
		},
		onSuccess: async (duplicated) => {
			if (duplicated) {
				void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byProject(duplicated.project_id) })
				void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
				toast.success(WEB_STRINGS.board.taskDuplicatedToast)
				await navigate({ to: '/tasks/$taskId', params: { taskId: duplicated.id } })
			}
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const deleteMutation = useMutation({
		mutationFn: async () => {
			const current = taskQuery.data
			if (!current) {
				return null
			}
			return tasksApi.remove(current.id, current.version)
		},
		onSuccess: async () => {
			const currentProjectId = taskQuery.data?.project_id
			setDeleteTaskOpen(false)
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() })
			toast.success(WEB_STRINGS.board.taskDeletedToast)
			if (currentProjectId) {
				await navigate({ to: '/projects/$projectId', params: { projectId: currentProjectId } })
			} else {
				await navigate({ to: '/projects' })
			}
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	if (taskQuery.isLoading) {
		return <PageSkeleton />
	}

	if (taskQuery.isError) {
		return (
			<RouteErrorFallback error={taskQuery.error} reset={() => void taskQuery.refetch()} backTo="/projects" />
		)
	}

	const task = taskQuery.data
	if (!task) {
		return <RouteErrorFallback backTo="/projects" />
	}

	const project = projectQuery.data
	const isReadOnly = project?.archived_at !== null && project?.archived_at !== undefined
	const isPending = updateMutation.isPending || duplicateMutation.isPending || deleteMutation.isPending

	return (
		<div className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
			<Breadcrumb>
				<BreadcrumbList>
					<BreadcrumbItem>
						<BreadcrumbLink render={<Link to="/projects" />}>{WEB_STRINGS.nav.projects}</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbItem>
						<BreadcrumbLink
							render={<Link to="/projects/$projectId" params={{ projectId: task.project_id }} />}
						>
							{project ? (project.icon ? `${project.icon} ${project.name}` : project.name) : '...'}
						</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbItem>
						<BreadcrumbPage>{task.title}</BreadcrumbPage>
					</BreadcrumbItem>
				</BreadcrumbList>
			</Breadcrumb>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-2">
					<StatusBadge status={task.status} />
					<AgentBadge createdBy={task.created_by} label={task.created_by_label} />
					<span className="text-xs text-muted-foreground">
						{updateMutation.isPending
							? WEB_STRINGS.notes.saving
							: isDirty
								? WEB_STRINGS.notes.unsaved
								: WEB_STRINGS.notes.saved}
					</span>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					{!task.parent_id && moveCandidates.length > 0 ? (
						<Button
							variant="outline"
							size="sm"
							disabled={isReadOnly || isPending}
							onClick={() => {
								setTargetProjectId(moveCandidates[0]?.id ?? '')
								setMoveOpen(true)
							}}
						>
							<FolderInputIcon />
							{WEB_STRINGS.common.move}
						</Button>
					) : null}
					<Button
						variant="outline"
						size="sm"
						disabled={isReadOnly || isPending}
						onClick={() => duplicateMutation.mutate()}
					>
						<CopyIcon />
						{WEB_STRINGS.board.duplicate}
					</Button>
					<Button
						variant="destructive"
						size="sm"
						disabled={isReadOnly || isPending}
						onClick={() => setDeleteTaskOpen(true)}
					>
						<Trash2Icon />
						{WEB_STRINGS.common.delete}
					</Button>
				</div>
			</div>

			<Card>
				<CardContent>
					<form
						className="flex flex-col gap-4"
						onSubmit={(event) => {
							event.preventDefault()
							if (isReadOnly || !title.trim()) {
								return
							}
							updateMutation.mutate(undefined)
						}}
					>
						<div className="flex flex-col gap-2">
							<Label htmlFor="task-page-title">{WEB_STRINGS.board.titleLabel}</Label>
							<Input
								id="task-page-title"
								value={title}
								onChange={(event) => {
									setTitle(event.target.value)
									setIsDirty(true)
									scheduleAutosave()
								}}
								disabled={isReadOnly}
								required
							/>
						</div>

						<div className="flex flex-col gap-2">
							<Label htmlFor="task-page-status">{WEB_STRINGS.board.statusLabel}</Label>
							<Select
								value={status}
								onValueChange={(value) => {
									if (value === 'todo' || value === 'doing' || value === 'done') {
										setStatus(value)
										updateMutation.mutate({ status: value })
									}
								}}
								disabled={isReadOnly}
							>
								<SelectTrigger id="task-page-status">
									<SelectValue>
										{(value: string) => {
											if (value === 'doing') {
												return WEB_STRINGS.board.doing
											}
											if (value === 'done') {
												return WEB_STRINGS.board.done
											}
											return WEB_STRINGS.board.todo
										}}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="todo">{WEB_STRINGS.board.todo}</SelectItem>
									<SelectItem value="doing">{WEB_STRINGS.board.doing}</SelectItem>
									<SelectItem value="done">{WEB_STRINGS.board.done}</SelectItem>
								</SelectContent>
							</Select>
						</div>

						<div className="flex flex-col gap-2">
							<Label htmlFor="task-page-description">{WEB_STRINGS.board.descriptionLabel}</Label>
							<Textarea
								id="task-page-description"
								value={description}
								onChange={(event) => {
									setDescription(event.target.value)
									setIsDirty(true)
									scheduleAutosave()
								}}
								placeholder={WEB_STRINGS.board.taskDescriptionPlaceholder}
								disabled={isReadOnly}
								rows={6}
							/>
						</div>

						<div className="flex justify-end">
							<Button type="submit" disabled={isReadOnly || isPending || !title.trim()}>
								<SaveIcon />
								{WEB_STRINGS.common.save}
							</Button>
						</div>
					</form>
				</CardContent>
			</Card>

			{!task.parent_id ? (
				<Card>
					<CardHeader>
						<CardTitle>{WEB_STRINGS.board.subtasksTitle}</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="flex flex-col gap-4">
							{subtasks.length > 0 ? (
								<Progress value={subtaskProgress}>
									<span className="text-xs text-muted-foreground">
										{completedSubtasks} / {subtasks.length}
									</span>
								</Progress>
							) : null}

							{subtasks.length === 0 ? (
								<p className="text-sm text-muted-foreground">{WEB_STRINGS.board.subtasksEmpty}</p>
							) : (
								<ul className="flex flex-col gap-2">
									{subtasks.map((subtask) => (
										<li key={subtask.id} className="flex items-center justify-between gap-2">
											<div className="flex min-w-0 flex-1 items-center gap-2">
												<Checkbox
													checked={subtask.status === 'done'}
													disabled={isReadOnly || toggleSubtaskMutation.isPending}
													onCheckedChange={() => toggleSubtaskMutation.mutate(subtask)}
												/>
												<span
													className={
														subtask.status === 'done'
															? 'truncate text-sm text-muted-foreground line-through'
															: 'truncate text-sm text-foreground'
													}
												>
													{subtask.title}
												</span>
											</div>
											<Button
												type="button"
												variant="ghost"
												size="icon-xs"
												aria-label={WEB_STRINGS.common.delete}
												disabled={isReadOnly}
												onClick={() => setDeletingSubtask(subtask)}
											>
												<Trash2Icon />
											</Button>
										</li>
									))}
								</ul>
							)}

							<form
								className="flex items-center gap-2"
								onSubmit={(event) => {
									event.preventDefault()
									if (!newSubtaskTitle.trim() || isReadOnly) {
										return
									}
									createSubtaskMutation.mutate()
								}}
							>
								<Input
									value={newSubtaskTitle}
									onChange={(event) => setNewSubtaskTitle(event.target.value)}
									placeholder={WEB_STRINGS.board.addSubtaskPlaceholder}
									disabled={isReadOnly}
								/>
								<Button
									type="submit"
									variant="outline"
									disabled={isReadOnly || createSubtaskMutation.isPending || !newSubtaskTitle.trim()}
								>
									<PlusIcon />
									{WEB_STRINGS.board.addSubtaskButton}
								</Button>
							</form>
						</div>
					</CardContent>
				</Card>
			) : null}

			<Card>
				<CardHeader>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<CardTitle>{WEB_STRINGS.board.linkedNotesTitle}</CardTitle>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isReadOnly}
							onClick={() => setCreateNoteOpen(true)}
						>
							<PlusIcon />
							{WEB_STRINGS.board.createNoteFromTask}
						</Button>
					</div>
				</CardHeader>
				<CardContent>
					<div className="flex flex-col gap-4">
						{linkedNotes.length === 0 ? (
							<p className="text-sm text-muted-foreground">{WEB_STRINGS.board.linkedNotesEmpty}</p>
						) : (
							<ul className="flex flex-col gap-2">
								{linkedNotes.map((note) => {
									const sessionLink = sessionLinks[note.id]
									return (
										<li key={note.id} className="flex items-center justify-between gap-2">
											<Link
												to="/notes/$noteId"
												params={{ noteId: note.id }}
												className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium text-foreground hover:underline"
											>
												<NotebookTextIcon className="size-4 shrink-0 text-muted-foreground" />
												<span className="truncate">{note.title}</span>
											</Link>
											{sessionLink && !isReadOnly ? (
												<Button
													type="button"
													variant="ghost"
													size="xs"
													disabled={unlinkNoteMutation.isPending}
													onClick={() => unlinkNoteMutation.mutate(sessionLink)}
												>
													<Unlink2Icon />
													{WEB_STRINGS.common.unlink}
												</Button>
											) : null}
										</li>
									)
								})}
							</ul>
						)}

						{linkableNotes.length > 0 && !isReadOnly ? (
							<div className="flex flex-wrap items-center gap-2">
								<Select
									value={linkNoteId}
									onValueChange={(value) => {
										if (value) {
											setLinkNoteId(value)
										}
									}}
								>
									<SelectTrigger>
										<SelectValue placeholder={WEB_STRINGS.board.selectNotePlaceholder}>
											{(value: string) =>
												linkableNotes.find((note) => note.id === value)?.title ??
												WEB_STRINGS.board.selectNotePlaceholder
											}
										</SelectValue>
									</SelectTrigger>
									<SelectContent>
										{linkableNotes.map((note) => (
											<SelectItem key={note.id} value={note.id}>
												{note.title}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={!linkNoteId || linkExistingNoteMutation.isPending}
									onClick={() => {
										if (linkNoteId) {
											linkExistingNoteMutation.mutate(linkNoteId)
										}
									}}
								>
									<Link2Icon />
									{WEB_STRINGS.board.linkExistingNote}
								</Button>
							</div>
						) : null}
					</div>
				</CardContent>
			</Card>

			<ResponsiveOverlay
				open={moveOpen}
				onOpenChange={setMoveOpen}
				title={WEB_STRINGS.board.moveTaskTitle}
				description={linkedNotes.length > 0 ? WEB_STRINGS.board.moveTaskWarning : undefined}
			>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (targetProjectId) {
							moveTaskMutation.mutate()
						}
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="move-task-project">{WEB_STRINGS.board.targetProjectLabel}</Label>
						<Select
							value={targetProjectId}
							onValueChange={(value) => {
								if (value) {
									setTargetProjectId(value)
								}
							}}
						>
							<SelectTrigger id="move-task-project">
								<SelectValue>
									{(value: string) => {
										const match = moveCandidates.find((candidate) => candidate.id === value)
										if (!match) {
											return WEB_STRINGS.board.targetProjectLabel
										}
										return match.icon ? `${match.icon} ${match.name}` : match.name
									}}
								</SelectValue>
							</SelectTrigger>
							<SelectContent>
								{moveCandidates.map((candidate) => (
									<SelectItem key={candidate.id} value={candidate.id}>
										{candidate.icon ? `${candidate.icon} ${candidate.name}` : candidate.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => setMoveOpen(false)}>
							{WEB_STRINGS.common.cancel}
						</Button>
						<Button type="submit" disabled={!targetProjectId || moveTaskMutation.isPending}>
							{WEB_STRINGS.common.move}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>

			<ResponsiveOverlay
				open={createNoteOpen}
				onOpenChange={setCreateNoteOpen}
				title={WEB_STRINGS.notes.createTitle}
			>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (newNoteTitle.trim()) {
							createNoteFromTaskMutation.mutate()
						}
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="task-new-note-title">{WEB_STRINGS.notes.titleLabel}</Label>
						<Input
							id="task-new-note-title"
							value={newNoteTitle}
							onChange={(event) => setNewNoteTitle(event.target.value)}
							placeholder={WEB_STRINGS.notes.titlePlaceholder}
							required
						/>
					</div>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => setCreateNoteOpen(false)}>
							{WEB_STRINGS.common.cancel}
						</Button>
						<Button type="submit" disabled={!newNoteTitle.trim() || createNoteFromTaskMutation.isPending}>
							{WEB_STRINGS.common.create}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>

			<ConfirmDeleteDialog
				open={deleteTaskOpen}
				onOpenChange={setDeleteTaskOpen}
				title={WEB_STRINGS.board.deleteTaskTitle}
				description={WEB_STRINGS.board.deleteTaskConfirm}
				isPending={deleteMutation.isPending}
				onConfirm={() => deleteMutation.mutate()}
			/>

			<ConfirmDeleteDialog
				open={deletingSubtask !== null}
				onOpenChange={(open) => {
					if (!open) {
						setDeletingSubtask(null)
					}
				}}
				title={WEB_STRINGS.board.deleteTaskTitle}
				description={WEB_STRINGS.board.deleteTaskConfirm}
				isPending={deleteSubtaskMutation.isPending}
				onConfirm={() => {
					if (deletingSubtask) {
						deleteSubtaskMutation.mutate(deletingSubtask)
					}
				}}
			/>
		</div>
	)
}
