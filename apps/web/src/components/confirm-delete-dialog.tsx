import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@not/ui/components/alert-dialog'
import { WEB_STRINGS } from '#/lib/strings'

interface ConfirmDeleteDialogProps {
	open: boolean
	onOpenChange: (open: boolean) => void
	title: string
	description: string
	confirmLabel?: string
	isPending?: boolean
	onConfirm: () => void
}

export function ConfirmDeleteDialog({
	open,
	onOpenChange,
	title,
	description,
	confirmLabel,
	isPending = false,
	onConfirm,
}: ConfirmDeleteDialogProps) {
	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent size="sm">
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>{WEB_STRINGS.common.cancel}</AlertDialogCancel>
					<AlertDialogAction variant="destructive" disabled={isPending} onClick={onConfirm}>
						{confirmLabel ?? WEB_STRINGS.common.delete}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
