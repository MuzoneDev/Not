import type {
	ActiveTask,
	ApiKeySummary,
	CreatedApiKey,
	CreateNoteBody,
	CreateProjectBody,
	CreateTaskBody,
	MoveNoteBody,
	MoveTaskBody,
	Note,
	NoteFromTaskResult,
	NoteSummary,
	PaginatedResponse,
	Project,
	Task,
	TaskNoteLink,
	TaskStatus,
	UpdateNoteBody,
	UpdateProjectBody,
	UpdateTaskBody,
} from './api-types'
import { getApiBaseUrl } from './env'
import { WEB_STRINGS } from './strings'

export class ApiError extends Error {
	readonly status: number

	constructor(status: number, message: string) {
		super(message)
		this.name = 'ApiError'
		this.status = status
	}
}

function resolveErrorMessage(status: number, fallback: string): string {
	if (status === 401) {
		return WEB_STRINGS.auth.sessionExpired
	}
	if (status === 404) {
		return WEB_STRINGS.errors.notFoundDescription
	}
	if (status === 409) {
		return WEB_STRINGS.errors.conflict
	}
	if (status === 429) {
		return WEB_STRINGS.errors.rateLimited
	}
	return fallback
}

export async function apiRequest<TResponse>(path: string, init: RequestInit = {}): Promise<TResponse> {
	const url = `${getApiBaseUrl()}${path}`
	const headers = new Headers(init.headers)
	if (init.body !== undefined && !headers.has('Content-Type')) {
		headers.set('Content-Type', 'application/json')
	}

	let response: Response
	try {
		response = await fetch(url, {
			...init,
			headers,
			credentials: 'include',
		})
	} catch {
		throw new ApiError(0, WEB_STRINGS.errors.network)
	}

	if (!response.ok) {
		let message: string = WEB_STRINGS.errors.genericDescription
		try {
			const body = (await response.json()) as { error?: unknown; message?: unknown }
			if (typeof body.error === 'string' && body.error.trim().length > 0) {
				message = body.error
			} else if (typeof body.message === 'string' && body.message.trim().length > 0) {
				message = body.message
			}
		} catch {
			// Ignore non-JSON error bodies and fall back to status copy.
		}
		throw new ApiError(response.status, resolveErrorMessage(response.status, message))
	}

	if (response.status === 204) {
		return undefined as TResponse
	}

	return (await response.json()) as TResponse
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
	const search = new URLSearchParams()
	for (const [key, value] of Object.entries(params)) {
		if (value !== undefined) {
			search.set(key, String(value))
		}
	}
	const query = search.toString()
	return query ? `?${query}` : ''
}

export const projectsApi = {
	list(options?: { includeArchived?: boolean; limit?: number; cursor?: string }) {
		const query = buildQuery({
			include_archived: options?.includeArchived ? 'true' : 'false',
			limit: options?.limit ?? 100,
			cursor: options?.cursor,
		})
		return apiRequest<PaginatedResponse<Project>>(`/projects${query}`)
	},
	get(projectId: string) {
		return apiRequest<Project>(`/projects/${projectId}`)
	},
	create(body: CreateProjectBody) {
		return apiRequest<Project>('/projects', { method: 'POST', body: JSON.stringify(body) })
	},
	update(projectId: string, body: UpdateProjectBody) {
		return apiRequest<Project>(`/projects/${projectId}`, { method: 'PATCH', body: JSON.stringify(body) })
	},
	remove(projectId: string, expectedVersion: number) {
		const query = buildQuery({ expected_version: expectedVersion })
		return apiRequest<{ id: string }>(`/projects/${projectId}${query}`, { method: 'DELETE' })
	},
}

export const tasksApi = {
	listByProject(
		projectId: string,
		options?: {
			status?: TaskStatus
			parentId?: string
			includeSubtasks?: boolean
			limit?: number
			cursor?: string
		},
	) {
		const query = buildQuery({
			status: options?.status,
			parent_id: options?.parentId,
			include_subtasks: options?.includeSubtasks ? 'true' : 'false',
			limit: options?.limit ?? 100,
			cursor: options?.cursor,
		})
		return apiRequest<PaginatedResponse<Task>>(`/projects/${projectId}/tasks${query}`)
	},
	listSubtasks(projectId: string, parentId: string) {
		const query = buildQuery({
			parent_id: parentId,
			include_subtasks: 'true',
			limit: 100,
		})
		return apiRequest<PaginatedResponse<Task>>(`/projects/${projectId}/tasks${query}`)
	},
	listActive(options?: { limit?: number; cursor?: string }) {
		const query = buildQuery({
			limit: options?.limit ?? 100,
			cursor: options?.cursor,
		})
		return apiRequest<PaginatedResponse<ActiveTask>>(`/tasks/active${query}`)
	},
	get(taskId: string) {
		return apiRequest<Task>(`/tasks/${taskId}`)
	},
	create(projectId: string, body: CreateTaskBody) {
		return apiRequest<Task>(`/projects/${projectId}/tasks`, { method: 'POST', body: JSON.stringify(body) })
	},
	update(taskId: string, body: UpdateTaskBody) {
		return apiRequest<Task>(`/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify(body) })
	},
	move(taskId: string, body: MoveTaskBody) {
		return apiRequest<Task>(`/tasks/${taskId}/move`, { method: 'POST', body: JSON.stringify(body) })
	},
	duplicate(taskId: string) {
		return apiRequest<Task>(`/tasks/${taskId}/duplicate`, { method: 'POST' })
	},
	remove(taskId: string, expectedVersion: number) {
		const query = buildQuery({ expected_version: expectedVersion })
		return apiRequest<{ id: string }>(`/tasks/${taskId}${query}`, { method: 'DELETE' })
	},
}

export const notesApi = {
	listGlobal(options?: { includeArchivedProjects?: boolean; limit?: number; cursor?: string }) {
		const query = buildQuery({
			include_archived_projects: options?.includeArchivedProjects ? 'true' : 'false',
			limit: options?.limit ?? 100,
			cursor: options?.cursor,
		})
		return apiRequest<PaginatedResponse<NoteSummary>>(`/notes${query}`)
	},
	listByProject(projectId: string, options?: { limit?: number; cursor?: string }) {
		const query = buildQuery({
			limit: options?.limit ?? 100,
			cursor: options?.cursor,
		})
		return apiRequest<PaginatedResponse<NoteSummary>>(`/projects/${projectId}/notes${query}`)
	},
	get(noteId: string) {
		return apiRequest<Note>(`/notes/${noteId}`)
	},
	create(projectId: string, body: CreateNoteBody) {
		return apiRequest<Note>(`/projects/${projectId}/notes`, { method: 'POST', body: JSON.stringify(body) })
	},
	update(noteId: string, body: UpdateNoteBody) {
		return apiRequest<Note>(`/notes/${noteId}`, { method: 'PATCH', body: JSON.stringify(body) })
	},
	move(noteId: string, body: MoveNoteBody) {
		return apiRequest<Note>(`/notes/${noteId}/move`, { method: 'POST', body: JSON.stringify(body) })
	},
	remove(noteId: string, expectedVersion: number) {
		const query = buildQuery({ expected_version: expectedVersion })
		return apiRequest<{ id: string }>(`/notes/${noteId}${query}`, { method: 'DELETE' })
	},
}

export const linksApi = {
	listNotesForTask(taskId: string) {
		return apiRequest<PaginatedResponse<NoteSummary>>(`/tasks/${taskId}/notes?limit=100`)
	},
	createNoteFromTask(taskId: string, body: CreateNoteBody) {
		return apiRequest<NoteFromTaskResult>(`/tasks/${taskId}/notes`, {
			method: 'POST',
			body: JSON.stringify(body),
		})
	},
	listTasksForNote(noteId: string) {
		return apiRequest<PaginatedResponse<Task>>(`/notes/${noteId}/tasks?limit=100`)
	},
	create(taskId: string, noteId: string) {
		return apiRequest<TaskNoteLink>('/links', {
			method: 'POST',
			body: JSON.stringify({ task_id: taskId, note_id: noteId }),
		})
	},
	remove(linkId: string, expectedVersion: number) {
		const query = buildQuery({ expected_version: expectedVersion })
		return apiRequest<{ id: string }>(`/links/${linkId}${query}`, { method: 'DELETE' })
	},
}

const API_KEY_PREFIX = 'not_'
const SECONDS_PER_DAY = 60 * 60 * 24

function parseApiKeySummary(raw: Record<string, unknown>): ApiKeySummary | null {
	const id = typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id.trim() : null
	if (!id) {
		return null
	}
	const prefix =
		typeof raw.prefix === 'string' && raw.prefix.trim().length > 0 ? raw.prefix.trim() : API_KEY_PREFIX
	const start = typeof raw.start === 'string' && raw.start.trim().length > 0 ? raw.start.trim() : prefix
	const name = typeof raw.name === 'string' && raw.name.trim().length > 0 ? raw.name.trim() : start
	const enabled = typeof raw.enabled === 'boolean' ? raw.enabled : true
	const createdAt =
		typeof raw.createdAt === 'string' && raw.createdAt.trim().length > 0
			? raw.createdAt
			: new Date().toISOString()
	const expiresAt =
		typeof raw.expiresAt === 'string' && raw.expiresAt.trim().length > 0 ? raw.expiresAt : null
	return { id, name, start, enabled, createdAt, expiresAt }
}

export const apiKeysApi = {
	async list(): Promise<ApiKeySummary[]> {
		const data = await apiRequest<unknown>('/api/auth/api-key/list')
		let rawItems: unknown[] = []
		if (Array.isArray(data)) {
			rawItems = data
		} else if (data && typeof data === 'object' && 'apiKeys' in data) {
			const candidate = (data as { apiKeys?: unknown }).apiKeys
			if (Array.isArray(candidate)) {
				rawItems = candidate
			}
		}
		const summaries: ApiKeySummary[] = []
		for (const item of rawItems) {
			if (item && typeof item === 'object') {
				const parsed = parseApiKeySummary(item as Record<string, unknown>)
				if (parsed) {
					summaries.push(parsed)
				}
			}
		}
		return summaries
	},
	async create(name: string, expiresInDays = 90): Promise<CreatedApiKey> {
		const data = await apiRequest<Record<string, unknown>>('/api/auth/api-key/create', {
			method: 'POST',
			body: JSON.stringify({
				name: name.trim(),
				prefix: API_KEY_PREFIX,
				expiresIn: expiresInDays * SECONDS_PER_DAY,
			}),
		})
		const rawKey = typeof data.key === 'string' ? data.key.trim() : ''
		if (!rawKey) {
			throw new ApiError(500, WEB_STRINGS.errors.genericDescription)
		}
		const summary = parseApiKeySummary(data)
		if (!summary) {
			throw new ApiError(500, WEB_STRINGS.errors.genericDescription)
		}
		return { summary, rawKey }
	},
	revoke(keyId: string) {
		return apiRequest<unknown>('/api/auth/api-key/delete', {
			method: 'POST',
			body: JSON.stringify({ keyId: keyId.trim() }),
		})
	},
}
