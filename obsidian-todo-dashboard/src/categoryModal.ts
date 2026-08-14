import { App, FuzzySuggestModal } from "obsidian";

export class CategoryPickerModal extends FuzzySuggestModal<string> {
	private categories: string[];
	private onChoose: (category: string) => void;

	constructor(app: App, categories: string[], onChoose: (category: string) => void) {
		super(app);
		this.categories = categories;
		this.onChoose = onChoose;
		this.setPlaceholder("Open which category as a tab?");
	}

	getItems(): string[] {
		return this.categories;
	}

	getItemText(item: string): string {
		return item;
	}

	onChooseItem(item: string): void {
		this.onChoose(item);
	}
}
