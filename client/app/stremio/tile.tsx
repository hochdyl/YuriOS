import { FlathubTile } from "@/client/app/flathub-tile";
import icon from "@/client/app/stremio/icon.svg";

export default class Stremio extends FlathubTile {
	title = "Stremio";
	icon = icon;
	color = "#7a4be0";
	order = 2;
	appId = "com.stremio.Stremio";
	appOptions = ["--no-window-decorations"];
}
