import icon from "@/client/app/options/icon.svg";
import OptionsPage from "@/client/app/options/page";
import { Tile } from "@/client/app/tile";
import { useMachineStore } from "@/client/store/machine";

export default class Options extends Tile {
	title = "Options";
	icon = icon;
	color = "#0f8a8a";
	order = 3;

	onMount() {
		useMachineStore.subscribe(({ systemUpdate }) =>
			this.setBadge(systemUpdate === "ready" ? "!" : null),
		);
	}

	onPress() {
		this.openPage(
			<OptionsPage
				onRestart={() =>
					this.runCommand(
						"systemctl reboot",
						"La box n'a pas pu redémarrer",
						"leave",
					)
				}
			/>,
		);
	}
}
