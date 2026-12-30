import { createRoot } from "react-dom/client";
import App from "@/client/app/app";
import icon from "@/client/app/power/icon.svg";
import { Tile } from "@/client/app/tile";

declare global {
	interface Window {
		tiles: FakeTile[];
	}
}

const TITLES = ["Games", "Movies", "Music"];

class FakeTile extends Tile {
	title: string;
	icon = icon;
	color = "#7a4be0";
	order: number;

	constructor(order: number) {
		super();
		this.title = TITLES[order] ?? `Tile ${order}`;
		this.order = order;
	}

	onPress() {
		this.runCommand(this.title.toLowerCase(), `${this.title} could not open`);
	}

	setBadge(value: string | null) {
		super.setBadge(value);
	}
}

const count = Number(new URLSearchParams(location.search).get("tiles"));
window.tiles = Array.from({ length: count }, (_, i) => new FakeTile(i));
createRoot(document.getElementById("root") as HTMLElement).render(
	<App tiles={window.tiles} />,
);
