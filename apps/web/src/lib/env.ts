const DEFAULT_API_URL = 'http://localhost:3001'

export function getApiBaseUrl(): string {
	const raw = import.meta.env.PUBLIC_WEB_API_URL
	if (typeof raw === 'string' && raw.trim().length > 0) {
		return raw.trim().replace(/\/+$/, '')
	}
	return DEFAULT_API_URL
}
