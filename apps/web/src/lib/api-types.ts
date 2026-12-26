export type ActorKind = 'human' | 'agent'

export type TaskStatus = 'todo' | 'doing' | 'done'

export interface PaginatedResponse<TItem> {
	items: TItem[]
	next_cursor: string | null
}

export interface Project {
	id: string
	name: string
	icon: string | null
	is_inbox: boolean
	pinned_at: string | null
	archived_at: string | null
	created_by: ActorKind
	created_by_label: string | null
	created_at: string
	updated_at: string
	version: number
}

export interface CreateProjectBody {
	name: string
	icon?: string | null
}

export interface UpdateProjectBody {
	expected_version: number
	name?: string
	icon?: string | null
	pinned?: boolean
	archived?: boolean
}

export interface Task {
	id: string
	project_id: string
	parent_id: string | null
	title: string
	status: TaskStatus
	description: string
	position: number
	created_by: ActorKind
	created_by_label: string | null
	created_at: string
	updated_at: string
	version: number
}

export interface ActiveTask extends Task {
	project_name: string
	project_icon: string | null
}

export interface CreateTaskBody {
	title: string
	description?: string
	status?: TaskStatus
	parent_id?: string | null
	position?: number
}

export interface UpdateTaskBody {
	expected_version: number
	title?: string
	description?: string
	status?: TaskStatus
	position?: number
}

export interface MoveTaskBody {
	expected_version: number
	target_project_id: string
	status?: TaskStatus
	position?: number
}

export interface NoteSummary {
	id: string
	project_id: string
	title: string
	body_preview: string
	pinned_at: string | null
	created_by: ActorKind
	created_by_label: string | null
	created_at: string
	updated_at: string
	version: number
}

export interface Note {
	id: string
	project_id: string
	title: string
	body_markdown: string
	pinned_at: string | null
	created_by: ActorKind
	created_by_label: string | null
	created_at: string
	updated_at: string
	version: number
}

export interface CreateNoteBody {
	title: string
	body_markdown?: string
	pinned?: boolean
}

export interface UpdateNoteBody {
	expected_version: number
	title?: string
	body_markdown?: string
	pinned?: boolean
}

export interface MoveNoteBody {
	expected_version: number
	target_project_id: string
}

export interface TaskNoteLink {
	id: string
	project_id: string
	task_id: string
	note_id: string
	created_by: ActorKind
	created_by_label: string | null
	created_at: string
	updated_at: string
	version: number
}

export interface NoteFromTaskResult {
	note: Note
	link: TaskNoteLink
}

export interface ApiKeySummary {
	id: string
	name: string
	start: string
	enabled: boolean
	createdAt: string
	expiresAt: string | null
}

export interface CreatedApiKey {
	summary: ApiKeySummary
	rawKey: string
}

export interface AuthUser {
	id: string
	name: string
	email: string
	image?: string | null
}

export interface AuthSession {
	user: AuthUser
	session: {
		id: string
		userId: string
		expiresAt: string
	}
}
