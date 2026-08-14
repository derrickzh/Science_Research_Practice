export type GroupMode = "due" | "tag";

export interface TodoDashboardSettings {
	includedFolders: string; // comma-separated; empty = whole vault
	excludedFolders: string; // comma-separated
	inboxFile: string;
	showCompleted: boolean;
	upcomingWindowDays: number;
	groupMode: GroupMode;
}

export const DEFAULT_SETTINGS: TodoDashboardSettings = {
	includedFolders: "",
	excludedFolders: "Templates",
	inboxFile: "Inbox.md",
	showCompleted: false,
	upcomingWindowDays: 7,
	groupMode: "due",
};
