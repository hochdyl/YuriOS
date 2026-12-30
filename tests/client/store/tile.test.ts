import { expect } from "@playwright/test";
import type { Tile } from "@/client/app/tile";
import { updateTile, useTileStore } from "@/client/store/tile";
import { test } from "@/tests/tools/unit";

test("a tile keeps its badge while its app is being installed", () => {
	const tile = { title: "Stremio" } as Tile;
	updateTile(tile, { badge: "!" });
	updateTile(tile, { installProgress: 0.5 });
	expect(useTileStore.getState().tiles.Stremio).toEqual({
		badge: "!",
		installProgress: 0.5,
	});
});
