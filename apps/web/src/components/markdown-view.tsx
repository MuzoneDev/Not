import { Badge } from '@not/ui/components/badge'
import { Button } from '@not/ui/components/button'
import { toast } from '@not/ui/components/sonner'
import { CheckIcon, CopyIcon, GitBranchIcon } from 'lucide-react'
import type * as React from 'react'
import { WEB_STRINGS } from '#/lib/strings'

interface MarkdownViewProps {
	content: string
	onWikiLinkClick?: (target: string) => void
}

function isSafeUrl(url: string): boolean {
	const trimmed = url.trim()
	if (trimmed.startsWith('/')) {
		return !trimmed.startsWith('//')
	}
	try {
		const parsed = new URL(trimmed)
		return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:'
	} catch {
		return false
	}
}

function renderInline(
	text: string,
	keyPrefix: string,
	onWikiLinkClick?: (target: string) => void,
): React.ReactNode[] {
	const pattern = /(`[^`]+`|\[\[[^\]]+\]\]|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g
	const nodes: React.ReactNode[] = []
	let lastIndex = 0
	let matchIndex = 0

	for (const match of text.matchAll(pattern)) {
		const index = match.index ?? 0
		if (index > lastIndex) {
			nodes.push(text.slice(lastIndex, index))
		}
		const token = match[0]
		const key = `${keyPrefix}-${matchIndex}`
		matchIndex += 1

		if (token.startsWith('`') && token.endsWith('`')) {
			nodes.push(
				<code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground">
					{token.slice(1, -1)}
				</code>,
			)
		} else if (token.startsWith('[[') && token.endsWith(']]')) {
			const target = token.slice(2, -2).trim()
			nodes.push(
				<button
					key={key}
					type="button"
					className="font-medium text-primary underline underline-offset-2"
					onClick={() => onWikiLinkClick?.(target)}
				>
					{target}
				</button>,
			)
		} else if (token.startsWith('**') && token.endsWith('**')) {
			nodes.push(<strong key={key}>{renderInline(token.slice(2, -2), key, onWikiLinkClick)}</strong>)
		} else if (token.startsWith('~~') && token.endsWith('~~')) {
			nodes.push(<del key={key}>{renderInline(token.slice(2, -2), key, onWikiLinkClick)}</del>)
		} else if (token.startsWith('*') && token.endsWith('*')) {
			nodes.push(<em key={key}>{renderInline(token.slice(1, -1), key, onWikiLinkClick)}</em>)
		} else if (token.startsWith('[')) {
			const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token)
			if (linkMatch && isSafeUrl(linkMatch[2])) {
				nodes.push(
					<a
						key={key}
						href={linkMatch[2]}
						target="_blank"
						rel="noreferrer noopener"
						className="font-medium text-primary underline underline-offset-2"
					>
						{linkMatch[1]}
					</a>,
				)
			} else {
				nodes.push(token)
			}
		} else {
			nodes.push(token)
		}

		lastIndex = index + token.length
	}

	if (lastIndex < text.length) {
		nodes.push(text.slice(lastIndex))
	}

	return nodes
}

function DiagramBlock({ code }: { code: string }) {
	async function handleCopy() {
		try {
			await navigator.clipboard.writeText(code)
			toast.success(WEB_STRINGS.common.copied)
		} catch {
			toast.error(WEB_STRINGS.errors.genericDescription)
		}
	}

	return (
		<div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<Badge variant="soft">
					<GitBranchIcon />
					{WEB_STRINGS.notes.diagramLabel}
				</Badge>
				<Button type="button" variant="ghost" size="xs" onClick={handleCopy}>
					<CopyIcon />
					{WEB_STRINGS.common.copy}
				</Button>
			</div>
			<pre className="overflow-x-auto rounded-lg bg-card p-3 font-mono text-xs leading-relaxed text-foreground">
				{code}
			</pre>
			<p className="text-xs text-muted-foreground">{WEB_STRINGS.notes.diagramFallbackNotice}</p>
		</div>
	)
}

export function MarkdownView({ content, onWikiLinkClick }: MarkdownViewProps) {
	if (!content.trim()) {
		return <p className="text-sm text-muted-foreground">{WEB_STRINGS.notes.bodyPlaceholder}</p>
	}

	const lines = content.replace(/\r\n/g, '\n').split('\n')
	const blocks: React.ReactNode[] = []
	let index = 0

	while (index < lines.length) {
		const line = lines[index]
		const trimmed = line.trim()

		if (!trimmed) {
			index += 1
			continue
		}

		if (trimmed.startsWith('```')) {
			const language = trimmed.slice(3).trim().toLowerCase()
			const codeLines: string[] = []
			index += 1
			while (index < lines.length && !lines[index].trim().startsWith('```')) {
				codeLines.push(lines[index])
				index += 1
			}
			index += 1
			const code = codeLines.join('\n')
			if (language === 'mermaid') {
				blocks.push(<DiagramBlock key={`mermaid-${index}`} code={code} />)
			} else {
				blocks.push(
					<pre
						key={`code-${index}`}
						className="overflow-x-auto rounded-xl border border-border bg-muted/50 p-4 font-mono text-xs leading-relaxed text-foreground"
					>
						<code>{code}</code>
					</pre>,
				)
			}
			continue
		}

		if (trimmed === '---' || trimmed === '***') {
			blocks.push(<hr key={`hr-${index}`} className="border-border" />)
			index += 1
			continue
		}

		const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed)
		if (headingMatch) {
			const level = headingMatch[1].length
			const headingContent = renderInline(headingMatch[2], `h-${index}`, onWikiLinkClick)
			if (level === 1) {
				blocks.push(
					<h1 key={`h1-${index}`} className="text-2xl font-semibold tracking-tight text-foreground">
						{headingContent}
					</h1>,
				)
			} else if (level === 2) {
				blocks.push(
					<h2 key={`h2-${index}`} className="text-xl font-semibold tracking-tight text-foreground">
						{headingContent}
					</h2>,
				)
			} else if (level === 3) {
				blocks.push(
					<h3 key={`h3-${index}`} className="text-lg font-semibold text-foreground">
						{headingContent}
					</h3>,
				)
			} else {
				blocks.push(
					<h4 key={`h4-${index}`} className="text-base font-semibold text-foreground">
						{headingContent}
					</h4>,
				)
			}
			index += 1
			continue
		}

		if (trimmed.startsWith('>')) {
			const quoteLines: Array<{ id: string; text: string }> = []
			while (index < lines.length && lines[index].trim().startsWith('>')) {
				quoteLines.push({ id: `ql-${index}`, text: lines[index].trim().replace(/^>\s?/, '') })
				index += 1
			}
			blocks.push(
				<blockquote
					key={`quote-${index}`}
					className="border-l-2 border-primary pl-4 text-sm italic text-muted-foreground"
				>
					{quoteLines.map((quoteLine) => (
						<p key={quoteLine.id}>{renderInline(quoteLine.text, quoteLine.id, onWikiLinkClick)}</p>
					))}
				</blockquote>,
			)
			continue
		}

		if (/^[-*]\s+\[[ xX]\]\s+/.test(trimmed)) {
			const checklistItems: Array<{ id: string; checked: boolean; text: string }> = []
			while (index < lines.length && /^[-*]\s+\[[ xX]\]\s+/.test(lines[index].trim())) {
				const itemLine = lines[index].trim()
				const checked = /^[-*]\s+\[[xX]\]\s+/.test(itemLine)
				const text = itemLine.replace(/^[-*]\s+\[[ xX]\]\s+/, '')
				checklistItems.push({ id: `ci-${index}`, checked, text })
				index += 1
			}
			blocks.push(
				<ul key={`check-${index}`} className="flex flex-col gap-1.5 text-sm text-foreground">
					{checklistItems.map((item) => (
						<li key={item.id} className="flex items-start gap-2">
							<span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded border border-border bg-muted">
								{item.checked ? <CheckIcon className="size-3 text-primary" /> : null}
							</span>
							<span className={item.checked ? 'text-muted-foreground line-through' : undefined}>
								{renderInline(item.text, item.id, onWikiLinkClick)}
							</span>
						</li>
					))}
				</ul>,
			)
			continue
		}

		if (/^[-*]\s+/.test(trimmed)) {
			const listItems: Array<{ id: string; text: string }> = []
			while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
				listItems.push({ id: `li-${index}`, text: lines[index].trim().replace(/^[-*]\s+/, '') })
				index += 1
			}
			blocks.push(
				<ul key={`ul-${index}`} className="flex list-disc flex-col gap-1 pl-5 text-sm text-foreground">
					{listItems.map((item) => (
						<li key={item.id}>{renderInline(item.text, item.id, onWikiLinkClick)}</li>
					))}
				</ul>,
			)
			continue
		}

		if (/^\d+\.\s+/.test(trimmed)) {
			const listItems: Array<{ id: string; text: string }> = []
			while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
				listItems.push({ id: `oli-${index}`, text: lines[index].trim().replace(/^\d+\.\s+/, '') })
				index += 1
			}
			blocks.push(
				<ol key={`ol-${index}`} className="flex list-decimal flex-col gap-1 pl-5 text-sm text-foreground">
					{listItems.map((item) => (
						<li key={item.id}>{renderInline(item.text, item.id, onWikiLinkClick)}</li>
					))}
				</ol>,
			)
			continue
		}

		if (
			trimmed.includes('|') &&
			index + 1 < lines.length &&
			/^\|?[\s:-]+\|[\s|:-]+\|?$/.test(lines[index + 1].trim())
		) {
			const parseRow = (rowLine: string, rowId: string) => {
				const rawCells = rowLine
					.trim()
					.replace(/^\|/, '')
					.replace(/\|$/, '')
					.split('|')
					.map((cell) => cell.trim())
				return rawCells.map((text, offset) => ({ id: `${rowId}-c${offset}`, text }))
			}
			const headers = parseRow(lines[index], `th-${index}`)
			index += 2
			const rows: Array<{ id: string; cells: Array<{ id: string; text: string }> }> = []
			while (index < lines.length && lines[index].trim().includes('|')) {
				const rowId = `tr-${index}`
				rows.push({ id: rowId, cells: parseRow(lines[index], rowId) })
				index += 1
			}
			blocks.push(
				<div key={`table-${index}`} className="overflow-x-auto rounded-lg border border-border">
					<table className="w-full border-collapse text-left text-sm">
						<thead className="bg-muted/60">
							<tr>
								{headers.map((header) => (
									<th key={header.id} className="border-b border-border px-3 py-2 font-medium">
										{renderInline(header.text, header.id, onWikiLinkClick)}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{rows.map((row) => (
								<tr key={row.id} className="border-b border-border last:border-b-0">
									{row.cells.map((cell) => (
										<td key={cell.id} className="px-3 py-2">
											{renderInline(cell.text, cell.id, onWikiLinkClick)}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>,
			)
			continue
		}

		const paragraphLines: string[] = [trimmed]
		index += 1
		while (
			index < lines.length &&
			lines[index].trim() &&
			!lines[index].trim().startsWith('#') &&
			!lines[index].trim().startsWith('```') &&
			!lines[index].trim().startsWith('>') &&
			!/^[-*]\s+/.test(lines[index].trim()) &&
			!/^\d+\.\s+/.test(lines[index].trim())
		) {
			paragraphLines.push(lines[index].trim())
			index += 1
		}
		blocks.push(
			<p key={`p-${index}`} className="text-sm leading-relaxed text-foreground">
				{renderInline(paragraphLines.join(' '), `p-${index}`, onWikiLinkClick)}
			</p>,
		)
	}

	return <div className="flex flex-col gap-3">{blocks}</div>
}
