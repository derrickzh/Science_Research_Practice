import { App, Plugin, PluginSettingTab, Setting, WorkspaceLeaf, debounce } from "obsidian";
import { TodoDashboardSettings, DEFAULT_SETTINGS } from "./settings";
import { TodoDashboardView, VIEW_TYPE_TODO_DASHBOARD } from "./view";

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
		let leaf: WorkspaceLeaf | null = workspace.getLeavesOfType(VIEW_TYPE_TODO_DASHBOARD)[0] ?? null;

		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_TODO_DASHBOARD, active: true });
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
