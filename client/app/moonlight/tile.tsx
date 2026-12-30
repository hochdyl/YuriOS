import { FlathubTile } from "@/client/app/flathub-tile";
import icon from "@/client/app/moonlight/icon.svg";

export default class Moonlight extends FlathubTile {
	title = "Moonlight";
	icon = icon;
	color = "#2f6fed";
	order = 1;
	appId = "com.moonlight_stream.Moonlight";
}
