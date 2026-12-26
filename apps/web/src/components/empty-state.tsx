import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@not/ui/components/empty'
import type * as React from 'react'

interface EmptyStateProps {
	icon: React.ReactNode
	title: string
	description: string
	action?: React.ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant="icon">{icon}</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
				<EmptyDescription>{description}</EmptyDescription>
			</EmptyHeader>
			{action ? <EmptyContent>{action}</EmptyContent> : null}
		</Empty>
	)
}
