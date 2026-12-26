import type { AuthSession } from './api-types'
import { getApiBaseUrl } from './env'
import { WEB_STRINGS } from './strings'

export async function fetchSession(): Promise<AuthSession | null> {
	const response = await fetch(`${getApiBaseUrl()}/api/auth/get-session`, {
		method: 'GET',
		credentials: 'include',
	})

	if (response.status === 401 || response.status === 404) {
		return null
	}

	if (!response.ok) {
		throw new Error(WEB_STRINGS.errors.genericDescription)
	}

	const payload = (await response.json()) as AuthSession | null
	if (!payload?.user) {
		return null
	}
	return payload
}

export function getSafeNextPath(raw: unknown, fallback = '/projects'): string {
	if (typeof raw !== 'string') {
		return fallback
	}
	const trimmed = raw.trim()
	if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
		return fallback
	}
	return trimmed
}

export async function startGoogleSignIn(callbackPath = '/projects'): Promise<void> {
	const safeCallback = getSafeNextPath(callbackPath, '/projects')
	const callbackUrl = new URL(safeCallback, window.location.origin).toString()
	const response = await fetch(`${getApiBaseUrl()}/api/auth/sign-in/social`, {
		method: 'POST',
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			provider: 'google',
			callbackURL: callbackUrl,
		}),
	})

	if (!response.ok) {
		throw new Error(WEB_STRINGS.auth.signInError)
	}

	const data = (await response.json()) as { url?: string }
	if (!data.url) {
		throw new Error(WEB_STRINGS.auth.signInError)
	}

	window.location.assign(data.url)
}

export async function signOut(): Promise<void> {
	await fetch(`${getApiBaseUrl()}/api/auth/sign-out`, {
		method: 'POST',
		credentials: 'include',
	})
}
