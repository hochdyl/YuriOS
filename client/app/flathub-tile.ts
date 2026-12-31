import { Tile } from "@/client/app/tile";
import { api } from "@/client/lib/api";
import { showMessage } from "@/client/store/message";
import { updateTile, useTileStore } from "@/client/store/tile";

export abstract class FlathubTile extends Tile {
	abstract appId: string;
	appOptions: string[] = [];

	onMount(): void {
		api.watchAppInstallProgress(this.appId, (installProgress) =>
			updateTile(this, { installProgress }),
		);
	}

	onPress(): void {
		const { tiles } = useTileStore.getState();
		const installProgress = tiles[this.title]?.installProgress ?? 1;
		if (installProgress < 1) {
			showMessage({
				tile: { source: this, loading: true },
				message: `${this.title} est en cours d'installation`,
			});
			return;
		}
		this.runCommand(
			["flatpak run", this.appId, ...this.appOptions].join(" "),
			`${this.title} n'a pas pu s'ouvrir`,
		);
	}
}
