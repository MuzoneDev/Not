import { Badge } from '@not/ui/components/badge'
import { Button } from '@not/ui/components/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@not/ui/components/card'
import { Input } from '@not/ui/components/input'
import { Label } from '@not/ui/components/label'
import { toast } from '@not/ui/components/sonner'
import { ToggleGroup, ToggleGroupItem } from '@not/ui/components/toggle-group'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CopyIcon, KeyRoundIcon, LogOutIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ConfirmDeleteDialog } from '#/components/confirm-delete-dialog'
import { ResponsiveOverlay } from '#/components/responsive-overlay'
import { PageSkeleton, RouteErrorFallback } from '#/components/route-states'
import { apiKeysApi } from '#/lib/api-client'
import type { ApiKeySummary } from '#/lib/api-types'
import { fetchSession, signOut } from '#/lib/auth'
import { getApiBaseUrl } from '#/lib/env'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'
import { applyThemeMode, readStoredTheme, type ThemeMode } from '#/lib/theme'

export const Route = createFileRoute('/_app/settings')({
	pendingComponent: PageSkeleton,
	errorComponent: RouteErrorFallback,
	component: SettingsPage,
})

function SettingsPage() {
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const [themeMode, setThemeMode] = useState<ThemeMode>('system')
	const [createKeyOpen, setCreateKeyOpen] = useState(false)
	const [keyName, setKeyName] = useState('')
	const [keyExpiryDays, setKeyExpiryDays] = useState('90')
	const [revealedKey, setRevealedKey] = useState<string | null>(null)
	const [revokingKey, setRevokingKey] = useState<ApiKeySummary | null>(null)

	const sessionQuery = useQuery({
		queryKey: queryKeys.auth.session(),
		queryFn: fetchSession,
	})

	const apiKeysQuery = useQuery({
		queryKey: queryKeys.apiKeys.all(),
		queryFn: () => apiKeysApi.list(),
	})

	const createKeyMutation = useMutation({
		mutationFn: () => {
			const parsedDays = Number.parseInt(keyExpiryDays, 10)
			const safeDays = Number.isFinite(parsedDays) && parsedDays >= 1 && parsedDays <= 365 ? parsedDays : 90
			return apiKeysApi.create(keyName.trim(), safeDays)
		},
		onSuccess: (created) => {
			setCreateKeyOpen(false)
			setKeyName('')
			setRevealedKey(created.rawKey)
			void queryClient.invalidateQueries({ queryKey: queryKeys.apiKeys.all() })
			toast.success(WEB_STRINGS.settings.apiKeyCreatedToast)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	const revokeKeyMutation = useMutation({
		mutationFn: (key: ApiKeySummary) => apiKeysApi.revoke(key.id),
		onSuccess: () => {
			setRevokingKey(null)
			void queryClient.invalidateQueries({ queryKey: queryKeys.apiKeys.all() })
			toast.success(WEB_STRINGS.settings.apiKeyRevokedToast)
		},
		onError: (error) => {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		},
	})

	useEffect(() => {
		setThemeMode(readStoredTheme())
	}, [])

	function handleThemeChange(next: ThemeMode) {
		setThemeMode(next)
		applyThemeMode(next)
	}

	async function handleCopyRevealedKey() {
		if (!revealedKey) {
			return
		}
		try {
			await navigator.clipboard.writeText(revealedKey)
			toast.success(WEB_STRINGS.common.copied)
		} catch {
			toast.error(WEB_STRINGS.errors.genericDescription)
		}
	}

	async function handleSignOut() {
		try {
			await signOut()
			queryClient.clear()
			toast.success(WEB_STRINGS.auth.signedOutToast)
			await navigate({ to: '/' })
		} catch (error) {
			toast.error(error instanceof Error ? error.message : WEB_STRINGS.errors.genericDescription)
		}
	}

	const user = sessionQuery.data?.user
	const apiKeys = apiKeysQuery.data ?? []

	return (
		<div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
			<div className="flex flex-col gap-1">
				<h1 className="text-2xl font-semibold tracking-tight text-foreground">
					{WEB_STRINGS.settings.title}
				</h1>
				<p className="text-sm text-muted-foreground">{WEB_STRINGS.settings.subtitle}</p>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>{WEB_STRINGS.settings.accountTitle}</CardTitle>
					<CardDescription>{user ? user.email : WEB_STRINGS.common.loading}</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center justify-between gap-4">
						<p className="text-sm font-medium text-foreground">{user?.name ?? ''}</p>
						<Button variant="outline" onClick={handleSignOut}>
							<LogOutIcon />
							{WEB_STRINGS.nav.signOut}
						</Button>
					</div>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex flex-col gap-1">
							<CardTitle>{WEB_STRINGS.settings.apiKeysTitle}</CardTitle>
							<CardDescription>{WEB_STRINGS.settings.apiKeysDescription}</CardDescription>
						</div>
						<Button size="sm" onClick={() => setCreateKeyOpen(true)}>
							<PlusIcon />
							{WEB_STRINGS.settings.createApiKey}
						</Button>
					</div>
				</CardHeader>
				<CardContent>
					{apiKeysQuery.isLoading ? (
						<p className="text-sm text-muted-foreground">{WEB_STRINGS.common.loading}</p>
					) : apiKeys.length === 0 ? (
						<p className="text-sm text-muted-foreground">{WEB_STRINGS.settings.apiKeysEmpty}</p>
					) : (
						<ul className="flex flex-col gap-3">
							{apiKeys.map((key) => (
								<li
									key={key.id}
									className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
								>
									<div className="flex min-w-0 flex-1 flex-col gap-1">
										<div className="flex flex-wrap items-center gap-2">
											<KeyRoundIcon className="size-4 shrink-0 text-muted-foreground" />
											<span className="truncate text-sm font-medium text-foreground">{key.name}</span>
											<Badge variant="agent">{key.start}...</Badge>
										</div>
										<span className="text-xs text-muted-foreground">
											{new Date(key.createdAt).toLocaleDateString('en-US', {
												month: 'short',
												day: 'numeric',
												year: 'numeric',
											})}
											{key.expiresAt
												? ` · expires ${new Date(key.expiresAt).toLocaleDateString('en-US', {
														month: 'short',
														day: 'numeric',
														year: 'numeric',
													})}`
												: ''}
										</span>
									</div>
									<Button type="button" variant="destructive" size="sm" onClick={() => setRevokingKey(key)}>
										<Trash2Icon />
										{WEB_STRINGS.common.revoke}
									</Button>
								</li>
							))}
						</ul>
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>{WEB_STRINGS.settings.appearanceTitle}</CardTitle>
					<CardDescription>{WEB_STRINGS.settings.appearanceDescription}</CardDescription>
				</CardHeader>
				<CardContent>
					<ToggleGroup
						value={[themeMode]}
						onValueChange={(values) => {
							const next = values[0]
							if (next === 'light' || next === 'dark' || next === 'system') {
								handleThemeChange(next)
							}
						}}
					>
						<ToggleGroupItem value="light">{WEB_STRINGS.settings.themeLight}</ToggleGroupItem>
						<ToggleGroupItem value="dark">{WEB_STRINGS.settings.themeDark}</ToggleGroupItem>
						<ToggleGroupItem value="system">{WEB_STRINGS.settings.themeSystem}</ToggleGroupItem>
					</ToggleGroup>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>{WEB_STRINGS.settings.apiTitle}</CardTitle>
					<CardDescription>{WEB_STRINGS.settings.apiDescription}</CardDescription>
				</CardHeader>
				<CardContent>
					<code className="text-xs text-muted-foreground">{getApiBaseUrl()}</code>
				</CardContent>
			</Card>

			<ResponsiveOverlay
				open={createKeyOpen}
				onOpenChange={setCreateKeyOpen}
				title={WEB_STRINGS.settings.createApiKey}
			>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault()
						if (keyName.trim()) {
							createKeyMutation.mutate()
						}
					}}
				>
					<div className="flex flex-col gap-2">
						<Label htmlFor="api-key-name">{WEB_STRINGS.settings.apiKeyNameLabel}</Label>
						<Input
							id="api-key-name"
							value={keyName}
							onChange={(event) => setKeyName(event.target.value)}
							placeholder={WEB_STRINGS.settings.apiKeyNamePlaceholder}
							required
						/>
					</div>
					<div className="flex flex-col gap-2">
						<Label htmlFor="api-key-expiry">{WEB_STRINGS.settings.apiKeyExpiryLabel}</Label>
						<Input
							id="api-key-expiry"
							type="number"
							min={1}
							max={365}
							value={keyExpiryDays}
							onChange={(event) => setKeyExpiryDays(event.target.value)}
						/>
					</div>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={() => setCreateKeyOpen(false)}>
							{WEB_STRINGS.common.cancel}
						</Button>
						<Button type="submit" disabled={!keyName.trim() || createKeyMutation.isPending}>
							{WEB_STRINGS.common.create}
						</Button>
					</div>
				</form>
			</ResponsiveOverlay>

			<ResponsiveOverlay
				open={revealedKey !== null}
				onOpenChange={(open) => {
					if (!open) {
						setRevealedKey(null)
					}
				}}
				title={WEB_STRINGS.settings.apiKeyCreatedTitle}
				description={WEB_STRINGS.settings.apiKeyCreatedDescription}
			>
				<div className="flex flex-col gap-4">
					<code className="break-all rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
						{revealedKey}
					</code>
					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" onClick={handleCopyRevealedKey}>
							<CopyIcon />
							{WEB_STRINGS.common.copy}
						</Button>
						<Button type="button" onClick={() => setRevealedKey(null)}>
							{WEB_STRINGS.common.close}
						</Button>
					</div>
				</div>
			</ResponsiveOverlay>

			<ConfirmDeleteDialog
				open={revokingKey !== null}
				onOpenChange={(open) => {
					if (!open) {
						setRevokingKey(null)
					}
				}}
				title={WEB_STRINGS.settings.revokeKeyTitle}
				description={WEB_STRINGS.settings.revokeKeyConfirm}
				confirmLabel={WEB_STRINGS.common.revoke}
				isPending={revokeKeyMutation.isPending}
				onConfirm={() => {
					if (revokingKey) {
						revokeKeyMutation.mutate(revokingKey)
					}
				}}
			/>
		</div>
	)
}
