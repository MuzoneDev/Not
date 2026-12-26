import { Button } from '@not/ui/components/button'
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@not/ui/components/select'
import { toast } from '@not/ui/components/sonner'
import { Textarea } from '@not/ui/components/textarea'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CopyIcon, Trash2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { tasksApi } from '#/lib/api-client'
import type { Task, TaskStatus } from '#/lib/api-types'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'
import { ResponsiveOverlay } from './responsive-overlay'
import { AgentBadge } from './status-badge'

interface TaskDetailOverlayProps {
	task: Task | null
	open: boolean
	readOnly?: boolean
	onOpenChange: (open: boolean) => void
}

export function TaskDetailOverlay({ task, open, readOnly = false, onOpenChange }: TaskDetailOverlayProps) {
	const queryClient = useQueryClient()
	const [title, setTitle] = useState('')
	const [description, setDescription] = useState('')
	const [status, setStatus] = useState<TaskStatus>('todo')

	useEffect(() => {
		if (task) {
			setTitle(task.title)
			setDescription(task.description)
			setStatus(task.status)
		}
	}, [task])

	const invalidateTasks = (projectId: string) => {
		void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byProject(projectId) })
		void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.active() })
	}

	const updateMutation = useMutation({
		mutationFn: async () => {
			if (!task) {
				return null
			}
			return tasksApi.update(task.id, {
				expected_version: task.version,
				title: title.trim(),
				description,
				status,
			})
		},
		onSuccess: () => {
			if (task) {
				invalidateTasks(task.project_id)
			}
			toast.success(WEB_STRINGS.board.taskUpdatedToast)
			onOpenChange(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const duplicateMutation = useMutation({
		mutationFn: async () => {
			if (!task) {
				return null
			}
			return tasksApi.duplicate(task.id)
		},
		onSuccess: () => {
			if (task) {
				invalidateTasks(task.project_id)
			}
			toast.success(WEB_STRINGS.board.taskDuplicatedToast)
			onOpenChange(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const deleteMutation = useMutation({
		mutationFn: async () => {
			if (!task) {
				return null
			}
			return tasksApi.remove(task.id, task.version)
		},
		onSuccess: () => {
			if (task) {
				invalidateTasks(task.project_id)
			}
			toast.success(WEB_STRINGS.board.taskDeletedToast)
			onOpenChange(false)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const isPending = updateMutation.isPending || duplicateMutation.isPending || deleteMutation.isPending

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault()
		if (readOnly || !title.trim()) {
			return
		}
		updateMutation.mutate()
	}

	return (
		<ResponsiveOverlay
			open={open}
			onOpenChange={onOpenChange}
			title={WEB_STRINGS.board.taskDetails}
			description={WEB_STRINGS.board.taskDetailsDescription}
		>
			{task ? (
				<form className="flex flex-col gap-4" onSubmit={handleSubmit}>
					{task.created_by === 'agent' ? (
						<div>
							<AgentBadge createdBy={task.created_by} label={task.created_by_label} />
						</div>
					) : null}

					<div className="flex flex-col gap-2">
						<Label htmlFor="task-detail-title">{WEB_STRINGS.board.titleLabel}</Label>
						<Input
							id="task-detail-title"
							value={title}
							onChange={(event) => setTitle(event.target.value)}
							disabled={readOnly}
							required
						/>
					</div>

					<div className="flex flex-col gap-2">
						<Label htmlFor="task-detail-status">{WEB_STRINGS.board.statusLabel}</Label>
						<Select
							value={status}
							onValueChange={(value) => {
								if (value === 'todo' || value === 'doing' || value === 'done') {
									setStatus(value)
								}
							}}
							disabled={readOnly}
						>
							<SelectTrigger id="task-detail-status">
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
						<Label htmlFor="task-detail-description">{WEB_STRINGS.board.descriptionLabel}</Label>
						<Textarea
							id="task-detail-description"
							value={description}
							onChange={(event) => setDescription(event.target.value)}
							placeholder={WEB_STRINGS.board.taskDescriptionPlaceholder}
							disabled={readOnly}
							rows={5}
						/>
					</div>

					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={readOnly || isPending}
								onClick={() => duplicateMutation.mutate()}
							>
								<CopyIcon />
								{WEB_STRINGS.board.duplicate}
							</Button>
							<Button
								type="button"
								variant="destructive"
								size="sm"
								disabled={readOnly || isPending}
								onClick={() => deleteMutation.mutate()}
							>
								<Trash2Icon />
								{WEB_STRINGS.common.delete}
							</Button>
						</div>

						<div className="flex gap-2">
							<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
								{WEB_STRINGS.common.cancel}
							</Button>
							<Button type="submit" disabled={readOnly || isPending || !title.trim()}>
								{WEB_STRINGS.common.save}
							</Button>
						</div>
					</div>
				</form>
			) : null}
		</ResponsiveOverlay>
	)
}
