export type ThemeMode = 'light' | 'dark' | 'system'

const THEME_STORAGE_KEY = 'not-theme-mode'

export function readStoredTheme(): ThemeMode {
	if (typeof window === 'undefined') {
		return 'system'
	}
	const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
	if (stored === 'light' || stored === 'dark' || stored === 'system') {
		return stored
	}
	return 'system'
}

export function applyThemeMode(mode: ThemeMode): void {
	if (typeof window === 'undefined') {
		return
	}
	window.localStorage.setItem(THEME_STORAGE_KEY, mode)
	const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
	const isDark = mode === 'dark' || (mode === 'system' && prefersDark)
	document.documentElement.classList.toggle('dark', isDark)
}
