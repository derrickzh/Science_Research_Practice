import { ItemView, WorkspaceLeaf, setIcon, Notice, ViewStateResult } from "obsidian";
import type TodoDashboardPlugin from "./main";
import { TaskItem, collectTasks, toggleTask, appendTaskToInbox, Priority } from "./parser";

export const VIEW_TYPE_TODO_DASHBOARD = "todo-dashboard-view";
export const UNCATEGORIZED = "Uncategorized";

type GroupName = "Overdue" | "Due today" | "Upcoming" | "Later" | "No date" | "Completed";

const GROUP_ORDER: GroupName[] = ["Overdue", "Due today", "Upcoming", "Later", "No date", "Completed"];

const PRIORITY_RANK: Record<Priority, number> = {
	highest: 0,
	high: 1,
	medium: 2,
	low: 3,
	lowest: 4,
	none: 5,
};

const PRIORITY_LABEL: Record<Priority, string> = {
	highest: "🔺",
	high: "⏫",
	medium: "🔼",
	low: "🔽",
	lowest: "⏬",
	none: "",
};

function formatDate(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${y}-${m}-${day}`;
}

function groupFor(task: TaskItem, today: string, windowEnd: string): GroupName {
	if (task.checked) return "Completed";
	if (!task.due) return "No date";
	if (task.due < today) return "Overdue";
	if (task.due === today) return "Due today";
	if (task.due <= windowEnd) return "Upcoming";
	return "Later";
}

export function topLevelTag(tag: string): string {
	const idx = tag.indexOf("/");
	return idx === -1 ? tag : tag.slice(0, idx);
}

function addToGroup(map: Map<string, TaskItem[]>, key: string, task: TaskItem): void {
	if (!map.has(key)) map.set(key, []);
	map.get(key)!.push(task);
}

const COMPLETED = "Completed";

function buildTagGroups(tasks: TaskItem[], showCompleted: boolean): Map<string, TaskItem[]> {
	const groups = new Map<string, TaskItem[]>();
	for (const task of tasks) {
		if (task.checked) {
			if (showCompleted) addToGroup(groups, COMPLETED, task);
			continue;
		}
		if (task.tags.length === 0) {
			addToGroup(groups, UNCATEGORIZED, task);
			continue;
		}
		const seen = new Set<string>();
		for (const tag of task.tags) {
			const top = topLevelTag(tag);
			if (seen.has(top)) continue;
			seen.add(top);
			addToGroup(groups, top, task);
		}
	}
	return groups;
}

function buildDueGroups(tasks: TaskItem[], showCompleted: boolean, upcomingWindowDays: number): Map<string, TaskItem[]> {
	const today = formatDate(new Date());
	const windowEnd = formatDate(new Date(Date.now() + upcomingWindowDays * 86400000));
	const groups = new Map<string, TaskItem[]>();
	for (const task of tasks) {
		if (task.checked && !showCompleted) continue;
		addToGroup(groups, groupFor(task, today, windowEnd), task);
	}
	return groups;
}

function sortTasks(tasks: TaskItem[]): void {
	tasks.sort((a, b) => {
		if (a.due !== b.due) return (a.due ?? "9999-99-99").localeCompare(b.due ?? "9999-99-99");
		if (a.priority !== b.priority) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
		return a.file.path.localeCompare(b.file.path);
	});
}

export class TodoDashboardView extends ItemView {
	plugin: TodoDashboardPlugin;
	category: string | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: TodoDashboardPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return VIEW_TYPE_TODO_DASHBOARD;
	}

	getDisplayText(): string {
		return this.category ? `To-do: ${this.category}` : "Todo Dashboard";
	}

	getIcon(): string {
		return this.category ? "tag" : "check-check";
	}

	getState(): Record<string, unknown> {
		return { category: this.category };
	}

	async setState(state: unknown, result: ViewStateResult): Promise<void> {
		if (state && typeof state === "object" && "category" in state) {
			this.category = (state as { category: string | null }).category ?? null;
		}
		await super.setState(state, result);
		await this.render();
	}

	async onOpen(): Promise<void> {
		await this.render();
	}

	private matchesCategory(task: TaskItem): boolean {
		if (!this.category) return true;
		if (this.category === UNCATEGORIZED) return task.tags.length === 0;
		return task.tags.some((t) => topLevelTag(t).toLowerCase() === this.category!.toLowerCase());
	}

	async render(): Promise<void> {
		const container = this.containerEl.children[1] ?? this.containerEl;
		container.empty();
		container.addClass("todo-dashboard-container");

		const header = container.createDiv({ cls: "todo-dashboard-header" });
		header.createEl("h3", { text: this.category ?? "Todo Dashboard" });

		const headerButtons = header.createDiv({ cls: "todo-dashboard-header-buttons" });
		if (this.category) {
			const backBtn = headerButtons.createEl("button", {
				cls: "todo-dashboard-refresh",
				attr: { "aria-label": "Back to full dashboard" },
			});
			setIcon(backBtn, "layout-dashboard");
			backBtn.onclick = () => this.plugin.activateView();
		}
		const refreshBtn = headerButtons.createEl("button", { cls: "todo-dashboard-refresh", attr: { "aria-label": "Refresh" } });
		setIcon(refreshBtn, "refresh-cw");
		refreshBtn.onclick = () => this.render();

		if (!this.category) {
			const pins = this.plugin.settings.pinnedCategories
				.split(",")
				.map((s) => s.trim())
				.filter((s) => s.length > 0);
			if (pins.length > 0) {
				const pinRow = container.createDiv({ cls: "todo-dashboard-pins" });
				for (const pin of pins) {
					const chip = pinRow.createEl("button", { cls: "todo-dashboard-pin-chip", text: pin });
					chip.onclick = () => this.plugin.activateCategoryView(pin);
				}
			}
		}

		const quickAdd = container.createDiv({ cls: "todo-dashboard-quickadd" });
		const input = quickAdd.createEl("input", {
			type: "text",
			cls: "todo-dashboard-input",
			attr: {
				placeholder: this.category
					? `Add a to-do tagged #${this.category}...`
					: `Add a to-do to ${this.plugin.settings.inboxFile}...`,
			},
		});
		const addBtn = quickAdd.createEl("button", { text: "Add" });

		const submit = async () => {
			const text = input.value.trim();
			if (!text) return;
			const tagSuffix = this.category && !text.toLowerCase().includes(`#${this.category.toLowerCase()}`) ? ` #${this.category}` : "";
			await appendTaskToInbox(this.app, this.plugin.settings, `${text}${tagSuffix}`);
			input.value = "";
			new Notice(`Added to ${this.plugin.settings.inboxFile}`);
			await this.render();
		};
		addBtn.onclick = submit;
		input.addEventListener("keydown", (evt) => {
			if (evt.key === "Enter") submit();
		});

		let tasks = await collectTasks(this.app, this.plugin.settings);
		const groupMode = this.plugin.settings.groupMode;
		let groups: Map<string, TaskItem[]>;
		let orderedNames: string[];
		let showOpenTabButtons = false;

		if (this.category) {
			tasks = tasks.filter((t) => this.matchesCategory(t));
			groups = buildDueGroups(tasks, this.plugin.settings.showCompleted, this.plugin.settings.upcomingWindowDays);
			orderedNames = GROUP_ORDER.filter((g) => groups.has(g));
		} else if (groupMode === "tag") {
			groups = buildTagGroups(tasks, this.plugin.settings.showCompleted);
			orderedNames = Array.from(groups.keys()).sort((a, b) => {
				if (a === COMPLETED) return 1;
				if (b === COMPLETED) return -1;
				if (a === UNCATEGORIZED) return 1;
				if (b === UNCATEGORIZED) return -1;
				return a.localeCompare(b);
			});
			showOpenTabButtons = true;
		} else {
			groups = buildDueGroups(tasks, this.plugin.settings.showCompleted, this.plugin.settings.upcomingWindowDays);
			orderedNames = GROUP_ORDER.filter((g) => groups.has(g));
		}

		for (const groupTasks of groups.values()) {
			sortTasks(groupTasks);
		}

		const list = container.createDiv({ cls: "todo-dashboard-list" });
		const totalOpen = tasks.filter((t) => !t.checked).length;

		if (totalOpen === 0) {
			list.createDiv({ cls: "todo-dashboard-empty", text: "Nothing outstanding. 🎉" });
		}

		for (const groupName of orderedNames) {
			const groupTasks = groups.get(groupName);
			if (!groupTasks || groupTasks.length === 0) continue;

			const section = list.createDiv({ cls: "todo-dashboard-group" });
			const titleRow = section.createDiv({ cls: "todo-dashboard-group-title-row" });
			const titleClass = this.category
				? ""
				: groupMode === "due"
				? `todo-dashboard-group-${groupName.toLowerCase().replace(/\s/g, "-")}`
				: "";
			titleRow.createEl("h4", {
				cls: `todo-dashboard-group-title ${titleClass}`.trim(),
				text: `${groupName} (${groupTasks.length})`,
			});

			if (showOpenTabButtons && groupName !== COMPLETED) {
				const openBtn = titleRow.createEl("button", {
					cls: "todo-dashboard-open-tab",
					attr: { "aria-label": `Open ${groupName} as its own tab` },
				});
				setIcon(openBtn, "external-link");
				openBtn.onclick = () => this.plugin.activateCategoryView(groupName);
			}

			for (const task of groupTasks) {
				this.renderTaskRow(section, task);
			}
		}
	}

	private renderTaskRow(parent: HTMLElement, task: TaskItem): void {
		const row = parent.createDiv({ cls: "todo-dashboard-row" });

		const checkbox = row.createEl("input", { type: "checkbox" });
		checkbox.checked = task.checked;
		checkbox.onchange = async () => {
			checkbox.disabled = true;
			await toggleTask(this.app, task);
			await this.render();
		};

		const main = row.createDiv({ cls: "todo-dashboard-row-main" });
		const textEl = main.createDiv({ cls: "todo-dashboard-text", text: task.text || "(empty task)" });
		if (task.checked) textEl.addClass("todo-dashboard-text-done");

		const meta = main.createDiv({ cls: "todo-dashboard-meta" });

		const fileLink = meta.createEl("a", { cls: "todo-dashboard-source", text: task.file.basename });
		fileLink.onclick = (evt) => {
			evt.preventDefault();
			this.app.workspace.openLinkText(task.file.path, "", false);
		};

		if (task.due) {
			meta.createSpan({ cls: "todo-dashboard-due", text: `📅 ${task.due}` });
		}
		if (task.priority !== "none") {
			meta.createSpan({ cls: "todo-dashboard-priority", text: PRIORITY_LABEL[task.priority] });
		}
		for (const tag of task.tags) {
			meta.createSpan({ cls: "todo-dashboard-tag", text: `#${tag}` });
		}
	}
}
