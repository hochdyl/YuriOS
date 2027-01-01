import icon from "@/client/app/power/icon.svg";
import { Tile } from "@/client/app/tile";

export default class Power extends Tile {
	title = "Éteindre";
	icon = icon;
	color = "#3d4653";
	order = 4;

	onPress() {
		this.runCommand(
			"systemctl poweroff",
			"La box n'a pas pu s'éteindre",
			"leave",
		);
	}
}
