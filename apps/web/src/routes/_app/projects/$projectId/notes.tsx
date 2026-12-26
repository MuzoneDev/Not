import { Badge } from '@not/ui/components/badge'
import { Button } from '@not/ui/components/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@not/ui/components/card'
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { toast } from '@not/ui/components/sonner'
import { Textarea } from '@not/ui/components/textarea'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { NotebookTextIcon, PinIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '#/components/empty-state'
import { ResponsiveOverlay } from '#/components/responsive-overlay'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { AgentBadge } from '#/components/status-badge'
import { notesApi, projectsApi } from '#/lib/api-client'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'

export const Route = createFileRoute('/_app/projects/$projectId/notes')({
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: ProjectNotesPage,
})

function ProjectNotesPage() {
	const { projectId } = Route.useParams()
	const queryClient = useQueryClient()
	const [addNoteOpen, setAddNoteOpen] = useState(false)
	const [newNoteTitle, setNewNoteTitle] = useState('')
	const [newNoteBody, setNewNoteBody] = useState('')

	const projectQuery = useQuery({
		queryKey: queryKeys.projects.detail(projectId),
		queryFn: () => projectsApi.get(projectId),
	})

	const notesQuery = useQuery({
		queryKey: queryKeys.notes.byProject(projectId),
		queryFn: () => notesApi.listByProject(projectId),
	})

	const createNoteMutation = useMutation({
		mutationFn: () =>
			notesApi.create(projectId, {
				title: newNoteTitle.trim(),
				body_markdown: newNoteBody,
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all() })
			toast.success(WEB_STRINGS.notes.createdToast)
			setNewNoteTitle('')
			setNewNoteBody('')
			setAddNoteOpen(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	if (notesQuery.isLoading) {
		return <PageSkeleton />
	}

	if (notesQuery.isError) {
		return <RouteErrorFallback error={notesQuery.error} reset={() => void notesQuery.refetch()} />
	}

	const isReadOnly = projectQuery.data?.archived_at !== null
	const projectNotes = notesQuery.data?.items ?? []

	return (
		<div className="flex flex-col gap-4">
			<div className="flex justify-end">
				<Button variant="outline" disabled={isReadOnly} onClick={() => setAddNoteOpen(true)}>
					<PlusIcon />
					{WEB_STRINGS.notes.newNote}
				</Button>
			</div>

			{projectNotes.length === 0 ? (
				<EmptyState
					icon={<NotebookTextIcon />}
					title={WEB_STRINGS.notes.emptyTitle}
					description={WEB_STRINGS.notes.emptyDescription}
					action={
						!isReadOnly ? (
							<Button onClick={() => setAddNoteOpen(true)}>
								<PlusIcon />
								{WEB_STRINGS.notes.newNote}
							</Button>
						) : undefined
					}
				/>
			) : (
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{projectNotes.map((note) => (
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
				open={addNoteOpen}
				onOpenChange={setAddNoteOpen}
				title={WEB_STRINGS.notes.createTitle}
			>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (!newNoteTitle.trim()) {
							return
						}
						createNoteMutation.mutate()
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="board-note-title">{WEB_STRINGS.notes.titleLabel}</Label>
						<Input
							id="board-note-title"
							value={newNoteTitle}
							onChange={(event) => setNewNoteTitle(event.target.value)}
							placeholder={WEB_STRINGS.notes.titlePlaceholder}
							required
						/>
					</div>
					<div className="flex flex-col gap-2">
						<Label htmlFor="board-note-body">{WEB_STRINGS.notes.bodyLabel}</Label>
						<Textarea
							id="board-note-body"
							value={newNoteBody}
							onChange={(event) => setNewNoteBody(event.target.value)}
							placeholder={WEB_STRINGS.notes.bodyPlaceholder}
							rows={5}
						/>
					</div>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => setAddNoteOpen(false)}>
							{WEB_STRINGS.common.cancel}
						</Button>
						<Button type="submit" disabled={createNoteMutation.isPending || !newNoteTitle.trim()}>
							{WEB_STRINGS.common.create}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>
		</div>
	)
}
