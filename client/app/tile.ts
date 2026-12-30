import type { ReactElement } from "react";
import { api } from "@/client/lib/api";
import { fadeInScreen, fadeOutScreen } from "@/client/lib/screen";
import { showMessage } from "@/client/store/message";
import { openPage, removeAllPages } from "@/client/store/page";
import { updateTile } from "@/client/store/tile";

export abstract class Tile {
	abstract title: string;
	abstract icon: string;
	abstract color: string;
	abstract order: number;
	abstract onPress(): void;
	onMount(): void {}

	protected setBadge(value: string | null): void {
		updateTile(this, { badge: value });
	}

	protected openPage(element: ReactElement): void {
		openPage(element, this.title, this);
	}

	protected async runCommand(
		command: string,
		errorMessage: string,
	): Promise<void> {
		await fadeOutScreen();
		removeAllPages();
		const commandSucceeded = await api.runCommand(command);
		if (!commandSucceeded)
			showMessage({
				tile: { source: this, badge: "!" },
				message: errorMessage,
			});
		fadeInScreen();
	}
}
