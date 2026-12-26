import { Badge } from '@not/ui/components/badge'
import { BotIcon, CheckCircle2Icon, CircleDashedIcon, ClockIcon } from 'lucide-react'
import type { ActorKind, TaskStatus } from '#/lib/api-types'
import { WEB_STRINGS } from '#/lib/strings'

interface StatusBadgeProps {
	status: TaskStatus
}

export function StatusBadge({ status }: StatusBadgeProps) {
	if (status === 'doing') {
		return (
			<Badge variant="warning">
				<ClockIcon />
				{WEB_STRINGS.board.doing}
			</Badge>
		)
	}
	if (status === 'done') {
		return (
			<Badge variant="success">
				<CheckCircle2Icon />
				{WEB_STRINGS.board.done}
			</Badge>
		)
	}
	return (
		<Badge variant="secondary">
			<CircleDashedIcon />
			{WEB_STRINGS.board.todo}
		</Badge>
	)
}

interface AgentBadgeProps {
	createdBy: ActorKind
	label?: string | null
}

export function AgentBadge({ createdBy, label }: AgentBadgeProps) {
	if (createdBy !== 'agent') {
		return null
	}
	return (
		<Badge variant="agent">
			<BotIcon />
			{label && label.trim().length > 0 ? label : WEB_STRINGS.common.agent}
		</Badge>
	)
}
