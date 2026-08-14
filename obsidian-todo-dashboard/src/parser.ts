import { App, TFile } from "obsidian";
import type { TodoDashboardSettings } from "./settings";

export type Priority = "highest" | "high" | "medium" | "low" | "lowest" | "none";

export interface TaskItem {
	file: TFile;
	line: number;
	raw: string;
	indent: string;
	checked: boolean;
	text: string;
	due: string | null; // YYYY-MM-DD
	priority: Priority;
	tags: string[];
}

const CHECKBOX_RE = /^(\s*)-\s\[( |x|X)\]\s(.*)$/;
const DUE_RE = /📅\s*(\d{4}-\d{2}-\d{2})/;
const TAG_RE = /#([A-Za-z0-9_/-]+)/g;

const PRIORITY_MARKERS: [string, Priority][] = [
	["🔺", "highest"],
	["⏫", "high"],
	["🔼", "medium"],
	["🔽", "low"],
	["⏬", "lowest"],
];

function stripMetadata(text: string): string {
	let cleaned = text.replace(DUE_RE, "");
	for (const [marker] of PRIORITY_MARKERS) {
		cleaned = cleaned.split(marker).join("");
	}
	// strip other common Tasks-plugin emoji metadata we don't surface separately
	cleaned = cleaned.replace(/[🛫⏳➕✅🔁]\s*\d{4}-\d{2}-\d{2}/g, "");
	cleaned = cleaned.replace(/🔁[^📅🛫⏳➕✅🔺⏫🔼🔽⏬]*/g, "");
	return cleaned.replace(/\s{2,}/g, " ").trim();
}

function parsePriority(text: string): Priority {
	for (const [marker, priority] of PRIORITY_MARKERS) {
		if (text.includes(marker)) return priority;
	}
	return "none";
}

function isExcluded(path: string, settings: TodoDashboardSettings): boolean {
	const excluded = settings.excludedFolders
		.split(",")
		.map((f) => f.trim())
		.filter((f) => f.length > 0);
	return excluded.some((folder) => path === folder || path.startsWith(folder.replace(/\/$/, "") + "/"));
}

function isExcludedFile(file: TFile, settings: TodoDashboardSettings): boolean {
	const excluded = settings.excludedFiles
		.split(",")
		.map((f) => f.trim().toLowerCase())
		.filter((f) => f.length > 0);
	return excluded.includes(file.name.toLowerCase()) || excluded.includes(file.basename.toLowerCase());
}

function getFrontmatterTags(app: App, file: TFile): string[] {
	const raw = app.metadataCache.getFileCache(file)?.frontmatter?.tags;
	if (!raw) return [];
	const arr = Array.isArray(raw) ? raw : [raw];
	return arr.map((t) => String(t).replace(/^#/, "").trim()).filter((t) => t.length > 0);
}

function isIncluded(path: string, settings: TodoDashboardSettings): boolean {
	const included = settings.includedFolders
		.split(",")
		.map((f) => f.trim())
		.filter((f) => f.length > 0);
	if (included.length === 0) return true;
	return included.some((folder) => path === folder || path.startsWith(folder.replace(/\/$/, "") + "/"));
}

export async function collectTasks(app: App, settings: TodoDashboardSettings): Promise<TaskItem[]> {
	const tasks: TaskItem[] = [];
	const files = app.vault.getMarkdownFiles();

	for (const file of files) {
		if (!isIncluded(file.path, settings)) continue;
		if (isExcluded(file.path, settings)) continue;
		if (isExcludedFile(file, settings)) continue;

		const noteTags = getFrontmatterTags(app, file);
		const content = await app.vault.cachedRead(file);
		const lines = content.split("\n");

		lines.forEach((line, idx) => {
			const match = CHECKBOX_RE.exec(line);
			if (!match) return;

			const [, indent, mark, rest] = match;
			const checked = mark.toLowerCase() === "x";
			const dueMatch = DUE_RE.exec(rest);
			const inlineTags = Array.from(rest.matchAll(TAG_RE)).map((m) => m[1]);

			tasks.push({
				file,
				line: idx,
				raw: line,
				indent,
				checked,
				text: stripMetadata(rest),
				due: dueMatch ? dueMatch[1] : null,
				priority: parsePriority(rest),
				tags: inlineTags.length > 0 ? inlineTags : noteTags,
			});
		});
	}

	return tasks;
}

export async function toggleTask(app: App, task: TaskItem): Promise<void> {
	const content = await app.vault.read(task.file);
	const lines = content.split("\n");
	if (lines[task.line] !== task.raw) {
		// File changed since scan; fall back to matching the first identical line.
		const idx = lines.findIndex((l) => l === task.raw);
		if (idx === -1) return;
		task.line = idx;
	}
	const match = CHECKBOX_RE.exec(lines[task.line]);
	if (!match) return;
	const [, indent, mark, rest] = match;
	const newMark = mark.toLowerCase() === "x" ? " " : "x";
	lines[task.line] = `${indent}- [${newMark}] ${rest}`;
	await app.vault.modify(task.file, lines.join("\n"));
}

export async function appendTaskToInbox(app: App, settings: TodoDashboardSettings, text: string): Promise<void> {
	const path = settings.inboxFile.endsWith(".md") ? settings.inboxFile : `${settings.inboxFile}.md`;
	let file = app.vault.getAbstractFileByPath(path);

	if (!file) {
		file = await app.vault.create(path, `- [ ] ${text}\n`);
		return;
	}

	if (file instanceof TFile) {
		const content = await app.vault.read(file);
		const separator = content.length > 0 && !content.endsWith("\n") ? "\n" : "";
		await app.vault.modify(file, `${content}${separator}- [ ] ${text}\n`);
	}
}
