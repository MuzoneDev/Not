export const queryKeys = {
	auth: {
		session: () => ['auth', 'session'] as const,
	},
	apiKeys: {
		all: () => ['api-keys'] as const,
	},
	projects: {
		all: () => ['projects'] as const,
		list: (includeArchived: boolean) => ['projects', 'list', { includeArchived }] as const,
		detail: (projectId: string) => ['projects', 'detail', projectId] as const,
	},
	tasks: {
		all: () => ['tasks'] as const,
		byProject: (projectId: string) => ['tasks', 'project', projectId] as const,
		subtasks: (taskId: string) => ['tasks', 'subtasks', taskId] as const,
		active: () => ['tasks', 'active'] as const,
		detail: (taskId: string) => ['tasks', 'detail', taskId] as const,
		notes: (taskId: string) => ['tasks', 'notes', taskId] as const,
	},
	notes: {
		all: () => ['notes'] as const,
		global: (includeArchivedProjects: boolean) => ['notes', 'global', { includeArchivedProjects }] as const,
		byProject: (projectId: string) => ['notes', 'project', projectId] as const,
		detail: (noteId: string) => ['notes', 'detail', noteId] as const,
		tasks: (noteId: string) => ['notes', 'tasks', noteId] as const,
	},
} as const
