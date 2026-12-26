import { Badge } from '@not/ui/components/badge'
import { Button } from '@not/ui/components/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@not/ui/components/card'
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@not/ui/components/select'
import { toast } from '@not/ui/components/sonner'
import { Textarea } from '@not/ui/components/textarea'
import { ToggleGroup, ToggleGroupItem } from '@not/ui/components/toggle-group'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { NotebookTextIcon, PinIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { EmptyState } from '#/components/empty-state'
import { ResponsiveOverlay } from '#/components/responsive-overlay'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { AgentBadge } from '#/components/status-badge'
import { notesApi, projectsApi } from '#/lib/api-client'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

type NoteFilter = 'all' | 'pinned' | 'agent'

interface NotesSearch {
	q?: string
	filter?: NoteFilter
}

function parseNoteFilter(value: unknown): NoteFilter | undefined {
	if (value === 'all' || value === 'pinned' || value === 'agent') {
		return value
	}
	return undefined
}

export const Route = createFileRoute('/_app/notes/')({
	validateSearch: (search: Record<string, unknown>): NotesSearch => ({
		q: typeof search.q === 'string' && search.q.length > 0 ? search.q : undefined,
		filter: parseNoteFilter(search.filter),
	}),
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: NotesPage,
})

function NotesPage() {
	const navigate = useNavigate({ from: '/notes/' })
	const { q, filter: filterParam } = Route.useSearch()
	const queryClient = useQueryClient()
	const [createOpen, setCreateOpen] = useState(false)
	const [projectId, setProjectId] = useState('')
	const [title, setTitle] = useState('')
	const [body, setBody] = useState('')

	const search = q ?? ''
	const filter: NoteFilter = filterParam ?? 'all'

	const notesQuery = useQuery({
		queryKey: queryKeys.notes.global(false),
		queryFn: () => notesApi.listGlobal({ includeArchivedProjects: false }),
	})

	const projectsQuery = useQuery({
		queryKey: queryKeys.projects.list(false),
		queryFn: () => projectsApi.list({ includeArchived: false }),
	})

	const activeProjects = useMemo(
		() => (projectsQuery.data?.items ?? []).filter((project) => project.archived_at === null),
		[projectsQuery.data?.items],
	)

	useEffect(() => {
		if (!projectId && activeProjects.length > 0) {
			const inbox = activeProjects.find((project) => project.is_inbox) ?? activeProjects[0]
			setProjectId(inbox.id)
		}
	}, [activeProjects, projectId])

	function updateSearchParams(next: NotesSearch) {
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
			notesApi.create(projectId, {
				title: title.trim(),
				body_markdown: body,
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all() })
			toast.success(WEB_STRINGS.notes.createdToast)
			setTitle('')
			setBody('')
			setCreateOpen(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const filteredNotes = useMemo(() => {
		const items = notesQuery.data?.items ?? []
		const query = search.trim().toLowerCase()
		return items.filter((note) => {
			if (filter === 'pinned' && note.pinned_at === null) {
				return false
			}
			if (filter === 'agent' && note.created_by !== 'agent') {
				return false
			}
			if (
				query.length > 0 &&
				!note.title.toLowerCase().includes(query) &&
				!note.body_preview.toLowerCase().includes(query)
			) {
				return false
			}
			return true
		})
	}, [notesQuery.data?.items, search, filter])

	if (notesQuery.isLoading) {
		return <PageSkeleton />
	}

	if (notesQuery.isError) {
		return <RouteErrorFallback error={notesQuery.error} reset={() => void notesQuery.refetch()} />
	}

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="flex flex-col gap-1">
					<h1 className="text-2xl font-semibold tracking-tight text-foreground">{WEB_STRINGS.notes.title}</h1>
					<p className="text-sm text-muted-foreground">{WEB_STRINGS.notes.subtitle}</p>
				</div>
				<Button onClick={() => setCreateOpen(true)} disabled={activeProjects.length === 0}>
					<PlusIcon />
					{WEB_STRINGS.notes.newNote}
				</Button>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex w-full max-w-xs items-center gap-2">
					<SearchIcon className="size-4 shrink-0 text-muted-foreground" />
					<Input
						value={search}
						onChange={(event) => updateSearchParams({ q: event.target.value })}
						placeholder={WEB_STRINGS.notes.searchPlaceholder}
					/>
				</div>

				<ToggleGroup
					value={[filter]}
					onValueChange={(values) => {
						const next = parseNoteFilter(values[0])
						if (next) {
							updateSearchParams({ filter: next === 'all' ? undefined : next })
						}
					}}
				>
					<ToggleGroupItem value="all">{WEB_STRINGS.common.all}</ToggleGroupItem>
					<ToggleGroupItem value="pinned">{WEB_STRINGS.common.pinned}</ToggleGroupItem>
					<ToggleGroupItem value="agent">{WEB_STRINGS.common.agent}</ToggleGroupItem>
				</ToggleGroup>
			</div>

			{filteredNotes.length === 0 ? (
				<EmptyState
					icon={<NotebookTextIcon />}
					title={WEB_STRINGS.notes.emptyTitle}
					description={WEB_STRINGS.notes.emptyDescription}
					action={
						activeProjects.length > 0 ? (
							<Button onClick={() => setCreateOpen(true)}>
								<PlusIcon />
								{WEB_STRINGS.notes.newNote}
							</Button>
						) : undefined
					}
				/>
			) : (
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{filteredNotes.map((note) => (
						<Card key={note.id}>
							<CardHeader>
								<CardTitle>
									<Link to="/notes/$noteId" params={{ noteId: note.id }} className="hover:underline">
										{note.title}
									</Link>
								</CardTitle>
								<CardDescription>{note.body_preview || WEB_STRINGS.notes.bodyPlaceholder}</CardDescription>
							</CardHeader>
							<CardContent>
								<div className="flex flex-wrap items-center gap-2">
									{note.pinned_at ? (
										<Badge variant="secondary">
											<PinIcon />
											{WEB_STRINGS.common.pinned}
										</Badge>
									) : null}
									<AgentBadge createdBy={note.created_by} label={note.created_by_label} />
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			)}

			<ResponsiveOverlay
				open={createOpen}
				onOpenChange={setCreateOpen}
				title={WEB_STRINGS.notes.createTitle}
				description={WEB_STRINGS.notes.createDescription}
			>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (!title.trim() || !projectId) {
							return
						}
						createMutation.mutate()
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="global-note-project">{WEB_STRINGS.notes.projectLabel}</Label>
						<Select
							value={projectId}
							onValueChange={(value) => {
								if (value) {
									setProjectId(value)
								}
							}}
						>
							<SelectTrigger id="global-note-project">
								<SelectValue placeholder={WEB_STRINGS.notes.projectLabel}>
									{(value: string) => {
										const match = activeProjects.find((project) => project.id === value)
										if (!match) {
											return WEB_STRINGS.notes.projectLabel
										}
										return match.icon ? `${match.icon} ${match.name}` : match.name
									}}
								</SelectValue>
							</SelectTrigger>
							<SelectContent>
								{activeProjects.map((project) => (
									<SelectItem key={project.id} value={project.id}>
										{project.icon ? `${project.icon} ${project.name}` : project.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="flex flex-col gap-2">
						<Label htmlFor="global-note-title">{WEB_STRINGS.notes.titleLabel}</Label>
						<Input
							id="global-note-title"
							value={title}
							onChange={(event) => setTitle(event.target.value)}
							placeholder={WEB_STRINGS.notes.titlePlaceholder}
							required
						/>
					</div>
					<div className="flex flex-col gap-2">
						<Label htmlFor="global-note-body">{WEB_STRINGS.notes.bodyLabel}</Label>
						<Textarea
							id="global-note-body"
							value={body}
							onChange={(event) => setBody(event.target.value)}
							placeholder={WEB_STRINGS.notes.bodyPlaceholder}
							rows={5}
						/>
					</div>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
							{WEB_STRINGS.common.cancel}
						</Button>
						<Button type="submit" disabled={createMutation.isPending || !title.trim() || !projectId}>
							{WEB_STRINGS.common.create}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>
		</div>
	)
}
