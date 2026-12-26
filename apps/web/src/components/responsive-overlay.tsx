import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '@not/ui/components/dialog'
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
} from '@not/ui/components/drawer'
import { useIsMobile } from '@not/ui/hooks/use-mobile'
import type * as React from 'react'

interface ResponsiveOverlayProps {
	open: boolean
	onOpenChange: (open: boolean) => void
	title: string
	description?: string
	children: React.ReactNode
}

export function ResponsiveOverlay({
	open,
	onOpenChange,
	title,
	description,
	children,
}: ResponsiveOverlayProps) {
	const isMobile = useIsMobile()

	if (isMobile) {
		return (
			<Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
				<DrawerContent>
					<DrawerHeader>
						<DrawerTitle>{title}</DrawerTitle>
						{description ? <DrawerDescription>{description}</DrawerDescription> : null}
					</DrawerHeader>
					<div className="overflow-y-auto px-4 pb-6">{children}</div>
				</DrawerContent>
			</Drawer>
		)
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					{description ? <DialogDescription>{description}</DialogDescription> : null}
				</DialogHeader>
				{children}
			</DialogContent>
		</Dialog>
	)
}
