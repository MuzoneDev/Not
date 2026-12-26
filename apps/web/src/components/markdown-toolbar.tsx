import { Button } from '@not/ui/components/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@not/ui/components/dropdown-menu'
import {
	BoldIcon,
	CheckSquareIcon,
	CodeIcon,
	GitBranchIcon,
	Heading2Icon,
	ItalicIcon,
	Link2Icon,
	ListIcon,
	QuoteIcon,
	StrikethroughIcon,
	TableIcon,
} from 'lucide-react'
import { WEB_STRINGS } from '#/lib/strings'

const DIAGRAM_TEMPLATES = {
	flowchart: '```mermaid\nflowchart TD\n    A[Start] --> B[Next step]\n```\n',
	sequence: '```mermaid\nsequenceDiagram\n    User->>API: Request\n    API-->>User: Response\n```\n',
	er: '```mermaid\nerDiagram\n    PROJECT ||--o{ TASK : contains\n    TASK }o--o{ NOTE : links\n```\n',
	class: '```mermaid\nclassDiagram\n    class Project {\n        +String name\n    }\n```\n',
} as const

interface MarkdownToolbarProps {
	onInsert: (snippet: string) => void
}

export function MarkdownToolbar({ onInsert }: MarkdownToolbarProps) {
	return (
		<div
			role="toolbar"
			aria-label={WEB_STRINGS.notes.toolbarLabel}
			className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/40 p-1"
		>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Heading"
				onClick={() => onInsert('\n## Heading\n')}
			>
				<Heading2Icon />
			</Button>
			<Button type="button" variant="ghost" size="icon-sm" title="Bold" onClick={() => onInsert('**bold**')}>
				<BoldIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Italic"
				onClick={() => onInsert('*italic*')}
			>
				<ItalicIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Strikethrough"
				onClick={() => onInsert('~~text~~')}
			>
				<StrikethroughIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Bullet list"
				onClick={() => onInsert('\n- Item\n')}
			>
				<ListIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Checklist"
				onClick={() => onInsert('\n- [ ] Task item\n')}
			>
				<CheckSquareIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Quote"
				onClick={() => onInsert('\n> Quote\n')}
			>
				<QuoteIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Code block"
				onClick={() => onInsert('\n```\ncode\n```\n')}
			>
				<CodeIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Table"
				onClick={() => onInsert('\n| Column 1 | Column 2 |\n| --- | --- |\n| Value 1 | Value 2 |\n')}
			>
				<TableIcon />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				title="Wiki link"
				onClick={() => onInsert('[[Note title]]')}
			>
				<Link2Icon />
			</Button>

			<DropdownMenu>
				<DropdownMenuTrigger render={<Button type="button" variant="ghost" size="sm" />}>
					<GitBranchIcon />
					Diagram
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start">
					<DropdownMenuItem onClick={() => onInsert(`\n${DIAGRAM_TEMPLATES.flowchart}`)}>
						Flowchart
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => onInsert(`\n${DIAGRAM_TEMPLATES.sequence}`)}>
						Sequence
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => onInsert(`\n${DIAGRAM_TEMPLATES.er}`)}>
						ER diagram
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => onInsert(`\n${DIAGRAM_TEMPLATES.class}`)}>
						Class diagram
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	)
}
