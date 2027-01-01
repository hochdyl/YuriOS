import type { ReactElement } from "react";
import { api } from "@/client/lib/api";
import {
	fadeInScreen,
	fadeOutScreen,
	RETURN_TRANSITION,
} from "@/client/lib/screen";
import { playSound, type SoundName } from "@/client/lib/sounds";
import { showMessage } from "@/client/store/message";
import { closePage, openPage, removeAllPages } from "@/client/store/page";
import { setRunningTile, updateTile } from "@/client/store/tile";

export abstract class Tile {
	abstract title: string;
	abstract icon: string;
	abstract color: string;
	abstract order: number;
	abstract onPress(): void;
	onMount(): void {}
	onSearch(): void {}

	protected setBadge(value: string | null): void {
		updateTile(this, { badge: value });
	}

	protected openPage(element: ReactElement): void {
		openPage(element, this.title, this);
	}

	protected openPageAboveApp(element: ReactElement): void {
		this.openPage(element);
		api.showWindow();
		fadeInScreen();
	}

	protected async runCommand(
		command: string,
		errorMessage: string,
		sound: SoundName = "open",
	): Promise<void> {
		await Promise.all([playSound(sound), fadeOutScreen()]);
		removeAllPages();
		setRunningTile(this);
		api.hideWindow();
		const commandSucceeded = await api.runCommand(command);
		setRunningTile(null);
		removeAllPages();
		api.showWindow();
		if (!commandSucceeded)
			showMessage({
				tile: { source: this, badge: "!" },
				message: errorMessage,
			});
		fadeInScreen();
	}
}

export async function returnToApp(): Promise<void> {
	closePage();
	await fadeOutScreen(RETURN_TRANSITION);
	api.hideWindow();
}
