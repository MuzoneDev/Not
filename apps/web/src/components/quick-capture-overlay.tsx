import { Button } from '@not/ui/components/button'
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@not/ui/components/select'
import { toast } from '@not/ui/components/sonner'
import { Textarea } from '@not/ui/components/textarea'
import { ToggleGroup, ToggleGroupItem } from '@not/ui/components/toggle-group'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { notesApi, tasksApi } from '#/lib/api-client'
import type { Project } from '#/lib/api-types'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'
import { ResponsiveOverlay } from './responsive-overlay'

type CaptureKind = 'task' | 'note'

interface QuickCaptureOverlayProps {
	open: boolean
	onOpenChange: (open: boolean) => void
	projects: Project[]
	defaultProjectId?: string
}

export function QuickCaptureOverlay({
	open,
	onOpenChange,
	projects,
	defaultProjectId,
}: QuickCaptureOverlayProps) {
	const queryClient = useQueryClient()
	const activeProjects = useMemo(() => projects.filter((project) => project.archived_at === null), [projects])
	const inboxProject = useMemo(
		() => activeProjects.find((project) => project.is_inbox) ?? activeProjects[0],
		[activeProjects],
	)

	const [kind, setKind] = useState<CaptureKind>('task')
	const [projectId, setProjectId] = useState<string>(defaultProjectId ?? inboxProject?.id ?? '')
	const [title, setTitle] = useState('')
	const [content, setContent] = useState('')

	useEffect(() => {
		if (open) {
			setProjectId(defaultProjectId ?? inboxProject?.id ?? '')
		}
	}, [open, defaultProjectId, inboxProject?.id])

	const createTaskMutation = useMutation({
		mutationFn: async () => {
			if (!projectId) {
				throw new Error(WEB_STRINGS.errors.notFoundDescription)
			}
			return tasksApi.create(projectId, {
				title: title.trim(),
				description: content.trim(),
				status: 'todo',
			})
		},
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byProject(projectId) })
			void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
			toast.success(WEB_STRINGS.board.taskCreatedToast)
			setTitle('')
			setContent('')
			onOpenChange(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const createNoteMutation = useMutation({
		mutationFn: async () => {
			if (!projectId) {
				throw new Error(WEB_STRINGS.errors.notFoundDescription)
			}
			return notesApi.create(projectId, {
				title: title.trim(),
				body_markdown: content,
			})
		},
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: queryKeys.notes.all() })
			toast.success(WEB_STRINGS.notes.createdToast)
			setTitle('')
			setContent('')
			onOpenChange(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const isPending = createTaskMutation.isPending || createNoteMutation.isPending

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault()
		if (!title.trim() || !projectId) {
			return
		}
		if (kind === 'task') {
			createTaskMutation.mutate()
		} else {
			createNoteMutation.mutate()
		}
	}

	return (
		<ResponsiveOverlay
			open={open}
			onOpenChange={onOpenChange}
			title={WEB_STRINGS.quickCapture.title}
			description={WEB_STRINGS.quickCapture.description}
		>
			<form className="flex flex-col gap-4" onSubmit={handleSubmit}>
				<ToggleGroup
					value={[kind]}
					onValueChange={(values) => {
						const next = values[0]
						if (next === 'task' || next === 'note') {
							setKind(next)
						}
					}}
				>
					<ToggleGroupItem value="task">{WEB_STRINGS.quickCapture.taskType}</ToggleGroupItem>
					<ToggleGroupItem value="note">{WEB_STRINGS.quickCapture.noteType}</ToggleGroupItem>
				</ToggleGroup>

				<div className="flex flex-col gap-2">
					<Label htmlFor="quick-capture-project">{WEB_STRINGS.quickCapture.projectLabel}</Label>
					<Select
						value={projectId}
						onValueChange={(value) => {
							if (value) {
								setProjectId(value)
							}
						}}
					>
						<SelectTrigger id="quick-capture-project">
							<SelectValue placeholder={WEB_STRINGS.quickCapture.projectLabel}>
								{(value: string) => {
									const match = activeProjects.find((project) => project.id === value)
									if (!match) {
										return WEB_STRINGS.quickCapture.projectLabel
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
					<Label htmlFor="quick-capture-title">
						{kind === 'task' ? WEB_STRINGS.board.titleLabel : WEB_STRINGS.notes.titleLabel}
					</Label>
					<Input
						id="quick-capture-title"
						value={title}
						onChange={(event) => setTitle(event.target.value)}
						placeholder={
							kind === 'task' ? WEB_STRINGS.board.taskTitlePlaceholder : WEB_STRINGS.notes.titlePlaceholder
						}
						required
					/>
				</div>

				<div className="flex flex-col gap-2">
					<Label htmlFor="quick-capture-content">
						{kind === 'task' ? WEB_STRINGS.board.descriptionLabel : WEB_STRINGS.notes.bodyLabel}
					</Label>
					<Textarea
						id="quick-capture-content"
						value={content}
						onChange={(event) => setContent(event.target.value)}
						placeholder={
							kind === 'task'
								? WEB_STRINGS.board.taskDescriptionPlaceholder
								: WEB_STRINGS.notes.bodyPlaceholder
						}
						rows={4}
					/>
				</div>

				<div className="flex justify-end gap-2">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{WEB_STRINGS.common.cancel}
					</Button>
					<Button type="submit" disabled={isPending || !title.trim() || !projectId}>
						{WEB_STRINGS.common.create}
					</Button>
				</div>
			</form>
		</ResponsiveOverlay>
	)
}
