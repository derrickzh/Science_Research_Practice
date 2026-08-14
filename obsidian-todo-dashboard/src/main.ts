import { App, Plugin, PluginSettingTab, Setting, WorkspaceLeaf, debounce } from "obsidian";
import { TodoDashboardSettings, DEFAULT_SETTINGS } from "./settings";
import { TodoDashboardView, VIEW_TYPE_TODO_DASHBOARD, topLevelTag, UNCATEGORIZED } from "./view";
import { collectTasks } from "./parser";
import { CategoryPickerModal } from "./categoryModal";

export default class TodoDashboardPlugin extends Plugin {
	settings!: TodoDashboardSettings;

	async onload(): Promise<void> {
		await this.loadSettings();

		this.registerView(VIEW_TYPE_TODO_DASHBOARD, (leaf) => new TodoDashboardView(leaf, this));

		this.addRibbonIcon("check-check", "Open Todo Dashboard", () => {
			this.activateView();
		});

		this.addCommand({
			id: "open-todo-dashboard",
			name: "Open Todo Dashboard",
			callback: () => this.activateView(),
		});

		this.addCommand({
			id: "open-todo-category",
			name: "Open Todo Category Tab...",
			callback: async () => {
				const tasks = await collectTasks(this.app, this.settings);
				const categories = new Set<string>();
				let hasUncategorized = false;
				for (const task of tasks) {
					if (task.tags.length === 0) {
						hasUncategorized = true;
						continue;
					}
					for (const tag of task.tags) categories.add(topLevelTag(tag));
				}
				const list = Array.from(categories).sort((a, b) => a.localeCompare(b));
				if (hasUncategorized) list.push(UNCATEGORIZED);

				if (list.length === 0) {
					return;
				}

				new CategoryPickerModal(this.app, list, (category) => this.activateCategoryView(category)).open();
			},
		});

		this.addSettingTab(new TodoDashboardSettingTab(this.app, this));

		const refreshOpenViews = debounce(
			() => {
				for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_TODO_DASHBOARD)) {
					const view = leaf.view;
					if (view instanceof TodoDashboardView) view.render();
				}
			},
			500,
			true
		);

		this.registerEvent(this.app.vault.on("modify", refreshOpenViews));
		this.registerEvent(this.app.vault.on("create", refreshOpenViews));
		this.registerEvent(this.app.vault.on("delete", refreshOpenViews));
	}

	onunload(): void {
		// Views are cleaned up automatically by Obsidian's leaf detachment.
	}

	async activateView(): Promise<void> {
		const { workspace } = this.app;
		let leaf: WorkspaceLeaf | null =
			workspace.getLeavesOfType(VIEW_TYPE_TODO_DASHBOARD).find((l) => {
				const view = l.view;
				return view instanceof TodoDashboardView && !view.category;
			}) ?? null;

		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_TODO_DASHBOARD, active: true });
		}

		workspace.revealLeaf(leaf);
	}

	async activateCategoryView(category: string): Promise<void> {
		const { workspace } = this.app;
		let leaf: WorkspaceLeaf | null =
			workspace.getLeavesOfType(VIEW_TYPE_TODO_DASHBOARD).find((l) => {
				const view = l.view;
				return view instanceof TodoDashboardView && view.category?.toLowerCase() === category.toLowerCase();
			}) ?? null;

		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_TODO_DASHBOARD, active: true, state: { category } });
		}

		workspace.revealLeaf(leaf);
	}

	async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

class TodoDashboardSettingTab extends PluginSettingTab {
	plugin: TodoDashboardPlugin;

	constructor(app: App, plugin: TodoDashboardPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl("h2", { text: "Todo Dashboard settings" });

		new Setting(containerEl)
			.setName("Group by")
			.setDesc(
				"Due date groups by Overdue/Today/Upcoming/etc. Tag groups by each task's top-level tag " +
					"(e.g. #yale/academics/courses groups under \"yale\"); untagged tasks land in Uncategorized."
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("due", "Due date")
					.addOption("tag", "Tag / category")
					.setValue(this.plugin.settings.groupMode)
					.onChange(async (value) => {
						this.plugin.settings.groupMode = value as "due" | "tag";
						await this.plugin.saveSettings();
						for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_TODO_DASHBOARD)) {
							const view = leaf.view;
							if (view instanceof TodoDashboardView) view.render();
						}
					})
			);

		new Setting(containerEl)
			.setName("Pinned categories")
			.setDesc(
				"Comma-separated top-level tags (e.g. hockey, academics, misc) shown as quick-launch buttons " +
					"at the top of the main dashboard. Each opens that category in its own tab. You can also open " +
					"any category as a tab via the command palette (\"Open Todo Category Tab...\") or the " +
					"external-link icon next to a group when grouped by Tag."
			)
			.addText((text) =>
				text
					.setPlaceholder("hockey, academics, misc")
					.setValue(this.plugin.settings.pinnedCategories)
					.onChange(async (value) => {
						this.plugin.settings.pinnedCategories = value;
						await this.plugin.saveSettings();
						for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_TODO_DASHBOARD)) {
							const view = leaf.view;
							if (view instanceof TodoDashboardView && !view.category) view.render();
						}
					})
			);

		new Setting(containerEl)
			.setName("Included folders")
			.setDesc("Comma-separated folder paths to scan. Leave empty to scan the whole vault.")
			.addText((text) =>
				text.setValue(this.plugin.settings.includedFolders).onChange(async (value) => {
					this.plugin.settings.includedFolders = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Excluded folders")
			.setDesc("Comma-separated folder paths to skip (e.g. Templates, Archive).")
			.addText((text) =>
				text.setValue(this.plugin.settings.excludedFolders).onChange(async (value) => {
					this.plugin.settings.excludedFolders = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Excluded files")
			.setDesc(
				"Comma-separated file names to always skip, matched anywhere in the vault regardless of folder " +
					"(e.g. AGENTS.md, CLAUDE.md) — useful for keeping instructional/example checkboxes out of the dashboard."
			)
			.addText((text) =>
				text.setValue(this.plugin.settings.excludedFiles).onChange(async (value) => {
					this.plugin.settings.excludedFiles = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Inbox file")
			.setDesc("New to-dos added from the dashboard's quick-add box are appended to this note.")
			.addText((text) =>
				text.setValue(this.plugin.settings.inboxFile).onChange(async (value) => {
					this.plugin.settings.inboxFile = value || DEFAULT_SETTINGS.inboxFile;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Show completed tasks")
			.setDesc("Include a Completed group at the bottom of the dashboard.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.showCompleted).onChange(async (value) => {
					this.plugin.settings.showCompleted = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Upcoming window (days)")
			.setDesc("Tasks due within this many days (after today) are grouped under Upcoming.")
			.addText((text) =>
				text
					.setValue(String(this.plugin.settings.upcomingWindowDays))
					.onChange(async (value) => {
						const n = parseInt(value, 10);
						this.plugin.settings.upcomingWindowDays = Number.isFinite(n) && n > 0 ? n : DEFAULT_SETTINGS.upcomingWindowDays;
						await this.plugin.saveSettings();
					})
			);
	}
}
