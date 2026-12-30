import { create } from "zustand";
import type { Tile } from "@/client/app/tile";

type TileState = {
	badge?: string | null;
	installProgress?: number;
};

type State = { tiles: Record<string, TileState> };

export const useTileStore = create<State>()(() => ({ tiles: {} }));

export function updateTile(tile: Tile, change: TileState): void {
	useTileStore.setState(({ tiles }) => ({
		tiles: { ...tiles, [tile.title]: { ...tiles[tile.title], ...change } },
	}));
}
