import { FlathubTile } from "@/client/app/flathub-tile";
import icon from "@/client/app/stremio/icon.svg";
import SearchPage from "@/client/app/stremio/search/page";
import { returnToApp } from "@/client/app/tile";
import { api } from "@/client/lib/api";

export default class Stremio extends FlathubTile {
	title = "Stremio";
	icon = icon;
	color = "#7a4be0";
	order = 2;
	appId = "com.stremio.Stremio";
	appOptions = ["--no-window-decorations"];

	onSearch(): void {
		this.openPageAboveApp(
			<SearchPage
				onSubmit={(words) => {
					api.openLink(
						this.appId,
						`stremio:///search?search=${encodeURIComponent(words)}`,
					);
					returnToApp();
				}}
			/>,
		);
	}
}
