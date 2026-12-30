import { createRoot } from "react-dom/client";
import App from "@/client/app/app";
import type { Tile } from "@/client/app/tile";

const tiles = Object.values(
	import.meta.glob<new () => Tile>("@/client/app/*/tile.tsx", {
		eager: true,
		import: "default",
	}),
)
	.map((TileClass) => new TileClass())
	.sort((a, b) => a.order - b.order);

createRoot(document.getElementById("root") as HTMLElement, {
	onUncaughtError: (error) => {
		reportError(error);
		window.close();
	},
}).render(<App tiles={tiles} />);
