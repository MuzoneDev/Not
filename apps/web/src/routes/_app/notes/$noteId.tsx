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
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@not/ui/components/select'
import { toast } from '@not/ui/components/sonner'
import { Textarea } from '@not/ui/components/textarea'
import { ToggleGroup, ToggleGroupItem } from '@not/ui/components/toggle-group'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
	CopyIcon,
	DownloadIcon,
	FolderInputIcon,
	PinIcon,
	PinOffIcon,
	SaveIcon,
	Trash2Icon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ConfirmDeleteDialog } from '#/components/confirm-delete-dialog'
import { MarkdownToolbar } from '#/components/markdown-toolbar'
import { MarkdownView } from '#/components/markdown-view'
import { ResponsiveOverlay } from '#/components/responsive-overlay'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { AgentBadge, StatusBadge } from '#/components/status-badge'
import { linksApi, notesApi, projectsApi } from '#/lib/api-client'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

type EditorMode = 'read' | 'edit' | 'source'

function sanitizeFilename(rawTitle: string): string {
	const cleaned = rawTitle
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
	return cleaned ? `${cleaned}.md` : 'note.md'
}

export const Route = createFileRoute('/_app/notes/$noteId')({
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: NoteEditorPage,
})

function NoteEditorPage() {
	const { noteId } = Route.useParams()
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const [mode, setMode] = useState<EditorMode>('edit')
	const [title, setTitle] = useState('')
	const [body, setBody] = useState('')
	const [isDirty, setIsDirty] = useState(false)
	const [deleteOpen, setDeleteOpen] = useState(false)
	const [moveOpen, setMoveOpen] = useState(false)
	const [targetProjectId, setTargetProjectId] = useState('')
	const autosaveTimerRef = useRef<number | null>(null)
	const textareaRef = useRef<HTMLTextAreaElement | null>(null)

	const noteQuery = useQuery({
		queryKey: queryKeys.notes.detail(noteId),
		queryFn: () => notesApi.get(noteId),
	})

	const projectId = noteQuery.data?.project_id
	const projectQuery = useQuery({
		queryKey: queryKeys.projects.detail(projectId ?? ''),
		queryFn: () => projectsApi.get(projectId ?? ''),
		enabled: Boolean(projectId),
	})

	const projectsQuery = useQuery({
		queryKey: queryKeys.projects.list(false),
		queryFn: () => projectsApi.list({ includeArchived: false }),
	})

	const linkedTasksQuery = useQuery({
		queryKey: queryKeys.notes.tasks(noteId),
		queryFn: () => linksApi.listTasksForNote(noteId),
	})

	const moveCandidates = useMemo(
		() =>
			(projectsQuery.data?.items ?? []).filter(
				(project) => project.archived_at === null && project.id !== projectId,
			),
		[projectsQuery.data?.items, projectId],
	)

	useEffect(() => {
		if (noteQuery.data && !isDirty) {
			setTitle(noteQuery.data.title)
			setBody(noteQuery.data.body_markdown)
		}
	}, [noteQuery.data, isDirty])

	useEffect(() => {
		return () => {
			if (autosaveTimerRef.current !== null) {
				window.clearTimeout(autosaveTimerRef.current)
			}
		}
	}, [])

	const saveMutation = useMutation({
		mutationFn: async (overrides?: { pinned?: boolean }) => {
			const current = noteQuery.data
			if (!current) {
				return null
			}
			return notesApi.update(current.id, {
				expected_version: current.version,
				title: title.trim() || current.title,
				body_markdown: body,
				pinned: overrides?.pinned,
			})
		},
		onSuccess: (updated) => {
			if (updated) {
				queryClient.setQueryData(queryKeys.notes.detail(noteId), updated)
				void queryClient.invalidateQueries({ queryKey: queryKeys.notes.global(false) })
				void queryClient.invalidateQueries({ queryKey: queryKeys.notes.byProject(updated.project_id) })
				setIsDirty(false)
			}
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const moveMutation = useMutation({
		mutationFn: async () => {
			const current = noteQuery.data
			if (!current || !targetProjectId) {
				return null
			}
			return notesApi.move(current.id, {
				expected_version: current.version,
				target_project_id: targetProjectId,
			})
		},
		onSuccess: (moved) => {
			if (moved) {
				setMoveOpen(false)
				setTargetProjectId('')
				queryClient.setQueryData(queryKeys.notes.detail(noteId), moved)
				void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all() })
				void queryClient.invalidateQueries({ queryKey: queryKeys.notes.tasks(noteId) })
				toast.success(WEB_STRINGS.notes.movedToast)
			}
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const deleteMutation = useMutation({
		mutationFn: async () => {
			const current = noteQuery.data
			if (!current) {
				return null
			}
			return notesApi.remove(current.id, current.version)
		},
		onSuccess: async () => {
			setDeleteOpen(false)
			void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all() })
			toast.success(WEB_STRINGS.notes.deletedToast)
			await navigate({ to: '/notes' })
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
			saveMutation.mutate(undefined)
		}, 400)
	}

	function handleInsertSnippet(snippet: string) {
		const textarea = textareaRef.current
		if (!textarea) {
			setBody((previous) => `${previous}${snippet}`)
			setIsDirty(true)
			scheduleAutosave()
			return
		}
		const start = textarea.selectionStart ?? body.length
		const end = textarea.selectionEnd ?? body.length
		const nextBody = `${body.slice(0, start)}${snippet}${body.slice(end)}`
		setBody(nextBody)
		setIsDirty(true)
		scheduleAutosave()
		window.requestAnimationFrame(() => {
			textarea.focus()
			const cursor = start + snippet.length
			textarea.setSelectionRange(cursor, cursor)
		})
	}

	async function handleCopyMarkdown() {
		try {
			await navigator.clipboard.writeText(body)
			toast.success(WEB_STRINGS.common.copied)
		} catch {
			toast.error(WEB_STRINGS.errors.genericDescription)
		}
	}

	function handleExportMarkdown() {
		const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' })
		const url = URL.createObjectURL(blob)
		const anchor = document.createElement('a')
		anchor.href = url
		anchor.download = sanitizeFilename(title)
		anchor.click()
		URL.revokeObjectURL(url)
	}

	function handleWikiLinkClick(target: string) {
		void navigate({ to: '/notes', search: { q: target } })
	}

	if (noteQuery.isLoading) {
		return <PageSkeleton />
	}

	if (noteQuery.isError) {
		return (
			<RouteErrorFallback error={noteQuery.error} reset={() => void noteQuery.refetch()} backTo="/notes" />
		)
	}

	const note = noteQuery.data
	if (!note) {
		return <RouteErrorFallback backTo="/notes" />
	}

	const project = projectQuery.data
	const isReadOnly = project?.archived_at !== null && project?.archived_at !== undefined
	const linkedTasks = linkedTasksQuery.data?.items ?? []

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
							render={<Link to="/projects/$projectId/notes" params={{ projectId: note.project_id }} />}
						>
							{project ? (project.icon ? `${project.icon} ${project.name}` : project.name) : '...'}
						</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbItem>
						<BreadcrumbPage>{note.title}</BreadcrumbPage>
					</BreadcrumbItem>
				</BreadcrumbList>
			</Breadcrumb>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-2">
					<span className="text-xs text-muted-foreground">
						{saveMutation.isPending
							? WEB_STRINGS.notes.saving
							: isDirty
								? WEB_STRINGS.notes.unsaved
								: WEB_STRINGS.notes.saved}
					</span>
					<AgentBadge createdBy={note.created_by} label={note.created_by_label} />
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<ToggleGroup
						value={[mode]}
						onValueChange={(values) => {
							const next = values[0]
							if (next === 'read' || next === 'edit' || next === 'source') {
								setMode(next)
							}
						}}
					>
						<ToggleGroupItem value="read">{WEB_STRINGS.common.read}</ToggleGroupItem>
						<ToggleGroupItem value="edit">{WEB_STRINGS.common.edit}</ToggleGroupItem>
						<ToggleGroupItem value="source">{WEB_STRINGS.common.source}</ToggleGroupItem>
					</ToggleGroup>

					<Button
						type="button"
						variant="outline"
						size="icon-sm"
						aria-label={WEB_STRINGS.notes.copyMarkdown}
						onClick={handleCopyMarkdown}
					>
						<CopyIcon />
					</Button>

					<Button
						type="button"
						variant="outline"
						size="icon-sm"
						aria-label={WEB_STRINGS.notes.exportMarkdown}
						onClick={handleExportMarkdown}
					>
						<DownloadIcon />
					</Button>

					{moveCandidates.length > 0 ? (
						<Button
							type="button"
							variant="outline"
							size="icon-sm"
							aria-label={WEB_STRINGS.notes.moveNoteTitle}
							disabled={isReadOnly}
							onClick={() => {
								setTargetProjectId(moveCandidates[0]?.id ?? '')
								setMoveOpen(true)
							}}
						>
							<FolderInputIcon />
						</Button>
					) : null}

					<Button
						type="button"
						variant="outline"
						size="icon-sm"
						aria-label={note.pinned_at ? WEB_STRINGS.notes.unpin : WEB_STRINGS.notes.pin}
						disabled={isReadOnly || saveMutation.isPending}
						onClick={() => saveMutation.mutate({ pinned: note.pinned_at === null })}
					>
						{note.pinned_at ? <PinOffIcon /> : <PinIcon />}
					</Button>

					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={isReadOnly || saveMutation.isPending || !isDirty}
						onClick={() => saveMutation.mutate(undefined)}
					>
						<SaveIcon />
						{WEB_STRINGS.common.save}
					</Button>

					<Button
						type="button"
						variant="destructive"
						size="icon-sm"
						aria-label={WEB_STRINGS.notes.deleteNote}
						disabled={isReadOnly || deleteMutation.isPending}
						onClick={() => setDeleteOpen(true)}
					>
						<Trash2Icon />
					</Button>
				</div>
			</div>

			{mode === 'read' ? (
				<article className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6">
					<h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
					<MarkdownView content={body} onWikiLinkClick={handleWikiLinkClick} />
				</article>
			) : (
				<div className="flex flex-col gap-4">
					<Input
						value={title}
						disabled={isReadOnly}
						onChange={(event) => {
							setTitle(event.target.value)
							setIsDirty(true)
							scheduleAutosave()
						}}
						placeholder={WEB_STRINGS.notes.titlePlaceholder}
					/>
					{mode === 'edit' && !isReadOnly ? <MarkdownToolbar onInsert={handleInsertSnippet} /> : null}
					<Textarea
						ref={textareaRef}
						value={body}
						disabled={isReadOnly}
						onChange={(event) => {
							setBody(event.target.value)
							setIsDirty(true)
							scheduleAutosave()
						}}
						placeholder={WEB_STRINGS.notes.bodyPlaceholder}
						rows={20}
					/>
				</div>
			)}

			<Card>
				<CardHeader>
					<CardTitle>{WEB_STRINGS.notes.linkedTasksTitle}</CardTitle>
				</CardHeader>
				<CardContent>
					{linkedTasks.length === 0 ? (
						<p className="text-sm text-muted-foreground">{WEB_STRINGS.notes.linkedTasksEmpty}</p>
					) : (
						<ul className="flex flex-col gap-2">
							{linkedTasks.map((task) => (
								<li key={task.id} className="flex items-center justify-between gap-2">
									<Link
										to="/tasks/$taskId"
										params={{ taskId: task.id }}
										className="min-w-0 flex-1 truncate text-sm font-medium text-foreground hover:underline"
									>
										{task.title}
									</Link>
									<StatusBadge status={task.status} />
								</li>
							))}
						</ul>
					)}
				</CardContent>
			</Card>

			<ResponsiveOverlay
				open={moveOpen}
				onOpenChange={setMoveOpen}
				title={WEB_STRINGS.notes.moveNoteTitle}
				description={linkedTasks.length > 0 ? WEB_STRINGS.notes.moveNoteWarning : undefined}
			>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (targetProjectId) {
							moveMutation.mutate()
						}
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="move-note-project">{WEB_STRINGS.board.targetProjectLabel}</Label>
						<Select
							value={targetProjectId}
							onValueChange={(value) => {
								if (value) {
									setTargetProjectId(value)
								}
							}}
						>
							<SelectTrigger id="move-note-project">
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
						<Button type="submit" disabled={!targetProjectId || moveMutation.isPending}>
							{WEB_STRINGS.common.move}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>

			<ConfirmDeleteDialog
				open={deleteOpen}
				onOpenChange={setDeleteOpen}
				title={WEB_STRINGS.notes.deleteNoteTitle}
				description={WEB_STRINGS.notes.deleteNoteConfirm}
				isPending={deleteMutation.isPending}
				onConfirm={() => deleteMutation.mutate()}
			/>
		</div>
	)
}
