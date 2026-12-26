import { Badge } from '@not/ui/components/badge'
import { Button } from '@not/ui/components/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@not/ui/components/card'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@not/ui/components/dropdown-menu'
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { toast } from '@not/ui/components/sonner'
import { ToggleGroup, ToggleGroupItem } from '@not/ui/components/toggle-group'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
	ArchiveIcon,
	ArchiveRestoreIcon,
	FolderKanbanIcon,
	MoreHorizontalIcon,
	PencilIcon,
	PinIcon,
	PinOffIcon,
	PlusIcon,
	SearchIcon,
	Trash2Icon,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConfirmDeleteDialog } from '#/components/confirm-delete-dialog'
import { EmptyState } from '#/components/empty-state'
import { ResponsiveOverlay } from '#/components/responsive-overlay'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { AgentBadge } from '#/components/status-badge'
import { projectsApi } from '#/lib/api-client'
import type { Project } from '#/lib/api-types'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

type ProjectFilter = 'all' | 'pinned' | 'archived'

interface ProjectsSearch {
	q?: string
	filter?: ProjectFilter
}

function parseProjectFilter(value: unknown): ProjectFilter | undefined {
	if (value === 'all' || value === 'pinned' || value === 'archived') {
		return value
	}
	return undefined
}

export const Route = createFileRoute('/_app/projects/')({
	validateSearch: (search: Record<string, unknown>): ProjectsSearch => ({
		q: typeof search.q === 'string' && search.q.length > 0 ? search.q : undefined,
		filter: parseProjectFilter(search.filter),
	}),
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: ProjectsPage,
})

function ProjectsPage() {
	const navigate = useNavigate({ from: '/projects/' })
	const { q, filter: filterParam } = Route.useSearch()
	const queryClient = useQueryClient()
	const [createOpen, setCreateOpen] = useState(false)
	const [newName, setNewName] = useState('')
	const [newIcon, setNewIcon] = useState('')
	const [editingProject, setEditingProject] = useState<Project | null>(null)
	const [editName, setEditName] = useState('')
	const [editIcon, setEditIcon] = useState('')
	const [deletingProject, setDeletingProject] = useState<Project | null>(null)

	const search = q ?? ''
	const filter: ProjectFilter = filterParam ?? 'all'
	const includeArchived = filter === 'archived'

	const projectsQuery = useQuery({
		queryKey: queryKeys.projects.list(includeArchived),
		queryFn: () => projectsApi.list({ includeArchived }),
	})

	function updateSearchParams(next: ProjectsSearch) {
		void navigate({
			search: (previous) => ({
				...previous,
				...next,
				q: next.q === '' ? undefined : (next.q ?? previous.q),
			}),
			replace: true,
		})
	}

	const createMutation = useMutation({
		mutationFn: () =>
			projectsApi.create({
				name: newName.trim(),
				icon: newIcon.trim() || null,
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() })
			toast.success(WEB_STRINGS.projects.createdToast)
			setNewName('')
			setNewIcon('')
			setCreateOpen(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const renameMutation = useMutation({
		mutationFn: async () => {
			if (!editingProject) {
				return null
			}
			return projectsApi.update(editingProject.id, {
				expected_version: editingProject.version,
				name: editName.trim(),
				icon: editIcon.trim() || null,
			})
		},
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() })
			toast.success(WEB_STRINGS.projects.updatedToast)
			setEditingProject(null)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const updateMutation = useMutation({
		mutationFn: ({ project, patch }: { project: Project; patch: { pinned?: boolean; archived?: boolean } }) =>
			projectsApi.update(project.id, {
				expected_version: project.version,
				...patch,
			}),
		onSuccess: (updated, variables) => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() })
			if (variables.patch.archived === true) {
				toast.success(WEB_STRINGS.projects.archivedToast, {
					duration: 5000,
					action: {
						label: WEB_STRINGS.common.undo,
						onClick: () => {
							void projectsApi
								.update(updated.id, { expected_version: updated.version, archived: false })
								.then(() => queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() }))
						},
					},
				})
			} else if (variables.patch.archived === false) {
				toast.success(WEB_STRINGS.projects.unarchivedToast, {
					duration: 5000,
					action: {
						label: WEB_STRINGS.common.undo,
						onClick: () => {
							void projectsApi
								.update(updated.id, { expected_version: updated.version, archived: true })
								.then(() => queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() }))
						},
					},
				})
			}
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const deleteMutation = useMutation({
		mutationFn: (project: Project) => projectsApi.remove(project.id, project.version),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() })
			toast.success(WEB_STRINGS.projects.deletedToast)
			setDeletingProject(null)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const filteredProjects = useMemo(() => {
		const items = projectsQuery.data?.items ?? []
		const query = search.trim().toLowerCase()
		return items.filter((project) => {
			if (filter === 'pinned' && project.pinned_at === null) {
				return false
			}
			if (filter === 'archived' && project.archived_at === null) {
				return false
			}
			if (filter === 'all' && project.archived_at !== null) {
				return false
			}
			if (query.length > 0 && !project.name.toLowerCase().includes(query)) {
				return false
			}
			return true
		})
	}, [projectsQuery.data?.items, search, filter])

	function openEditProject(project: Project) {
		setEditingProject(project)
		setEditName(project.name)
		setEditIcon(project.icon ?? '')
	}

	if (projectsQuery.isLoading) {
		return <PageSkeleton />
	}

	if (projectsQuery.isError) {
		return <RouteErrorFallback error={projectsQuery.error} reset={() => void projectsQuery.refetch()} />
	}

	const hasAnyProjects = (projectsQuery.data?.items.length ?? 0) > 0

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="flex flex-col gap-1">
					<h1 className="text-2xl font-semibold tracking-tight text-foreground">
						{WEB_STRINGS.projects.title}
					</h1>
					<p className="text-sm text-muted-foreground">{WEB_STRINGS.projects.subtitle}</p>
				</div>
				<Button onClick={() => setCreateOpen(true)}>
					<PlusIcon />
					{WEB_STRINGS.projects.newProject}
				</Button>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex w-full max-w-xs items-center gap-2">
					<SearchIcon className="size-4 shrink-0 text-muted-foreground" />
					<Input
						value={search}
						onChange={(event) => updateSearchParams({ q: event.target.value })}
						placeholder={WEB_STRINGS.projects.searchPlaceholder}
					/>
				</div>

				<ToggleGroup
					value={[filter]}
					onValueChange={(values) => {
						const next = parseProjectFilter(values[0])
						if (next) {
							updateSearchParams({ filter: next === 'all' ? undefined : next })
						}
					}}
				>
					<ToggleGroupItem value="all">{WEB_STRINGS.common.all}</ToggleGroupItem>
					<ToggleGroupItem value="pinned">{WEB_STRINGS.common.pinned}</ToggleGroupItem>
					<ToggleGroupItem value="archived">{WEB_STRINGS.common.archived}</ToggleGroupItem>
				</ToggleGroup>
			</div>

			{filteredProjects.length === 0 ? (
				<EmptyState
					icon={<FolderKanbanIcon />}
					title={hasAnyProjects ? WEB_STRINGS.projects.emptyFilteredTitle : WEB_STRINGS.projects.emptyTitle}
					description={
						hasAnyProjects
							? WEB_STRINGS.projects.emptyFilteredDescription
							: WEB_STRINGS.projects.emptyDescription
					}
					action={
						!hasAnyProjects ? (
							<Button onClick={() => setCreateOpen(true)}>
								<PlusIcon />
								{WEB_STRINGS.projects.newProject}
							</Button>
						) : undefined
					}
				/>
			) : (
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{filteredProjects.map((project) => (
						<Card key={project.id}>
							<CardHeader>
								<div className="flex items-start justify-between gap-2">
									<div className="min-w-0 flex-1">
										<CardTitle>
											<Link
												to="/projects/$projectId"
												params={{ projectId: project.id }}
												className="hover:underline"
											>
												{project.icon ? `${project.icon} ` : null}
												{project.name}
											</Link>
										</CardTitle>
									</div>
									<DropdownMenu>
										<DropdownMenuTrigger
											render={<Button variant="ghost" size="icon-sm" aria-label={WEB_STRINGS.common.more} />}
										>
											<MoreHorizontalIcon />
										</DropdownMenuTrigger>
										<DropdownMenuContent align="end">
											{!project.archived_at ? (
												<DropdownMenuItem onClick={() => openEditProject(project)}>
													<PencilIcon />
													{WEB_STRINGS.common.rename}
												</DropdownMenuItem>
											) : null}
											<DropdownMenuItem
												onClick={() =>
													updateMutation.mutate({
														project,
														patch: { pinned: project.pinned_at === null },
													})
												}
											>
												{project.pinned_at ? <PinOffIcon /> : <PinIcon />}
												{project.pinned_at ? WEB_STRINGS.projects.unpin : WEB_STRINGS.projects.pin}
											</DropdownMenuItem>
											{!project.is_inbox ? (
												<DropdownMenuItem
													onClick={() =>
														updateMutation.mutate({
															project,
															patch: { archived: project.archived_at === null },
														})
													}
												>
													{project.archived_at ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
													{project.archived_at
														? WEB_STRINGS.projects.unarchive
														: WEB_STRINGS.projects.archive}
												</DropdownMenuItem>
											) : null}
											{!project.is_inbox ? (
												<DropdownMenuItem variant="destructive" onClick={() => setDeletingProject(project)}>
													<Trash2Icon />
													{WEB_STRINGS.common.delete}
												</DropdownMenuItem>
											) : null}
										</DropdownMenuContent>
									</DropdownMenu>
								</div>
								<CardDescription>
									{new Date(project.updated_at).toLocaleDateString('en-US', {
										month: 'short',
										day: 'numeric',
										year: 'numeric',
									})}
								</CardDescription>
							</CardHeader>
							<CardContent>
								<div className="flex flex-wrap items-center gap-2">
									{project.is_inbox ? (
										<Badge variant="soft">{WEB_STRINGS.projects.generalBadge}</Badge>
									) : null}
									{project.pinned_at ? (
										<Badge variant="secondary">
											<PinIcon />
											{WEB_STRINGS.common.pinned}
										</Badge>
									) : null}
									{project.archived_at ? (
										<Badge variant="outline">{WEB_STRINGS.projects.archivedBadge}</Badge>
									) : null}
									<AgentBadge createdBy={project.created_by} label={project.created_by_label} />
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			)}

			<ResponsiveOverlay
				open={createOpen}
				onOpenChange={setCreateOpen}
				title={WEB_STRINGS.projects.createTitle}
				description={WEB_STRINGS.projects.createDescription}
			>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (!newName.trim()) {
							return
						}
						createMutation.mutate()
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="project-name">{WEB_STRINGS.projects.nameLabel}</Label>
						<Input
							id="project-name"
							value={newName}
							onChange={(event) => setNewName(event.target.value)}
							placeholder={WEB_STRINGS.projects.namePlaceholder}
							required
						/>
					</div>
					<div className="flex flex-col gap-2">
						<Label htmlFor="project-icon">{WEB_STRINGS.projects.iconLabel}</Label>
						<Input
							id="project-icon"
							value={newIcon}
							onChange={(event) => setNewIcon(event.target.value)}
							placeholder={WEB_STRINGS.projects.iconPlaceholder}
							maxLength={32}
						/>
					</div>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
							{WEB_STRINGS.common.cancel}
						</Button>
						<Button type="submit" disabled={createMutation.isPending || !newName.trim()}>
							{WEB_STRINGS.common.create}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>

			<ResponsiveOverlay
				open={editingProject !== null}
				onOpenChange={(open) => {
					if (!open) {
						setEditingProject(null)
					}
				}}
				title={WEB_STRINGS.projects.editTitle}
				description={WEB_STRINGS.projects.editDescription}
			>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (!editName.trim()) {
							return
						}
						renameMutation.mutate()
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="edit-project-name">{WEB_STRINGS.projects.nameLabel}</Label>
						<Input
							id="edit-project-name"
							value={editName}
							onChange={(event) => setEditName(event.target.value)}
							required
						/>
					</div>
					<div className="flex flex-col gap-2">
						<Label htmlFor="edit-project-icon">{WEB_STRINGS.projects.iconLabel}</Label>
						<Input
							id="edit-project-icon"
							value={editIcon}
							onChange={(event) => setEditIcon(event.target.value)}
							placeholder={WEB_STRINGS.projects.iconPlaceholder}
							maxLength={32}
						/>
					</div>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => setEditingProject(null)}>
							{WEB_STRINGS.common.cancel}
						</Button>
						<Button type="submit" disabled={renameMutation.isPending || !editName.trim()}>
							{WEB_STRINGS.common.save}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>

			<ConfirmDeleteDialog
				open={deletingProject !== null}
				onOpenChange={(open) => {
					if (!open) {
						setDeletingProject(null)
					}
				}}
				title={WEB_STRINGS.projects.deleteTitle}
				description={WEB_STRINGS.projects.deleteConfirm}
				isPending={deleteMutation.isPending}
				onConfirm={() => {
					if (deletingProject) {
						deleteMutation.mutate(deletingProject)
					}
				}}
			/>
		</div>
	)
}
