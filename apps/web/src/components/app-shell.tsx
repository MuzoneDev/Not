import { Avatar, AvatarFallback, AvatarImage } from '@not/ui/components/avatar'
import { Button } from '@not/ui/components/button'
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarTrigger,
} from '@not/ui/components/sidebar'
import { toast } from '@not/ui/components/sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { FolderKanbanIcon, LogOutIcon, NotebookTextIcon, PlusIcon, SettingsIcon, ZapIcon } from 'lucide-react'
import type * as React from 'react'
import { useState } from 'react'
import { projectsApi } from '#/lib/api-client'
import type { AuthUser } from '#/lib/api-types'
import { signOut } from '#/lib/auth'
import { queryKeys } from '#/lib/query-keys'
import { WEB_STRINGS } from '#/lib/strings'
import { QuickCaptureOverlay } from './quick-capture-overlay'

interface AppShellProps {
	user: AuthUser
	children: React.ReactNode
}

function getInitials(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean)
	if (parts.length === 0) {
		return 'N'
	}
	if (parts.length === 1) {
		return parts[0].slice(0, 2).toUpperCase()
	}
	return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

export function AppShell({ user, children }: AppShellProps) {
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const pathname = useRouterState({ select: (state) => state.location.pathname })
	const [quickCaptureOpen, setQuickCaptureOpen] = useState(false)

	const projectsQuery = useQuery({
		queryKey: queryKeys.projects.list(false),
		queryFn: () => projectsApi.list({ includeArchived: false }),
	})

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

	const isProjectsActive = pathname.startsWith('/projects') || pathname.startsWith('/tasks')
	const isActiveActive = pathname.startsWith('/active')
	const isNotesActive = pathname.startsWith('/notes')
	const isSettingsActive = pathname.startsWith('/settings')

	return (
		<SidebarProvider>
			<Sidebar>
				<SidebarHeader>
					<div className="flex items-center justify-between gap-2 px-2 py-1">
						<Link to="/projects" className="text-base font-semibold tracking-tight text-foreground">
							{WEB_STRINGS.appName}
						</Link>
						<Button size="sm" onClick={() => setQuickCaptureOpen(true)}>
							<PlusIcon />
							{WEB_STRINGS.nav.quickCapture}
						</Button>
					</div>
				</SidebarHeader>

				<SidebarContent>
					<SidebarGroup>
						<SidebarGroupLabel>{WEB_STRINGS.appName}</SidebarGroupLabel>
						<SidebarGroupContent>
							<SidebarMenu>
								<SidebarMenuItem>
									<SidebarMenuButton isActive={isProjectsActive} render={<Link to="/projects" />}>
										<FolderKanbanIcon />
										<span>{WEB_STRINGS.nav.projects}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
								<SidebarMenuItem>
									<SidebarMenuButton isActive={isActiveActive} render={<Link to="/active" />}>
										<ZapIcon />
										<span>{WEB_STRINGS.nav.active}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
								<SidebarMenuItem>
									<SidebarMenuButton isActive={isNotesActive} render={<Link to="/notes" />}>
										<NotebookTextIcon />
										<span>{WEB_STRINGS.nav.notes}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
								<SidebarMenuItem>
									<SidebarMenuButton isActive={isSettingsActive} render={<Link to="/settings" />}>
										<SettingsIcon />
										<span>{WEB_STRINGS.nav.settings}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
							</SidebarMenu>
						</SidebarGroupContent>
					</SidebarGroup>
				</SidebarContent>

				<SidebarFooter>
					<div className="flex items-center gap-3 px-2 py-2">
						<Avatar size="sm">
							{user.image ? <AvatarImage src={user.image} alt={user.name} /> : null}
							<AvatarFallback>{getInitials(user.name)}</AvatarFallback>
						</Avatar>
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-medium text-foreground">{user.name}</p>
							<p className="truncate text-xs text-muted-foreground">{user.email}</p>
						</div>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={WEB_STRINGS.nav.signOut}
							onClick={handleSignOut}
						>
							<LogOutIcon />
						</Button>
					</div>
				</SidebarFooter>
			</Sidebar>

			<SidebarInset>
				<header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
					<SidebarTrigger aria-label={WEB_STRINGS.nav.collapseSidebar} />
				</header>
				<main className="flex-1">{children}</main>
			</SidebarInset>

			<QuickCaptureOverlay
				open={quickCaptureOpen}
				onOpenChange={setQuickCaptureOpen}
				projects={projectsQuery.data?.items ?? []}
			/>
		</SidebarProvider>
	)
}
