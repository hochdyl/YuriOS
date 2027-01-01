import { create } from "zustand";
import type { Tile } from "@/client/app/tile";

type TileState = {
	badge?: string | null;
	installProgress?: number;
};

type State = { tiles: Record<string, TileState>; runningTile: Tile | null };

export const useTileStore = create<State>()(() => ({
	tiles: {},
	runningTile: null,
}));

export function updateTile(tile: Tile, change: TileState): void {
	useTileStore.setState(({ tiles }) => ({
		tiles: { ...tiles, [tile.title]: { ...tiles[tile.title], ...change } },
	}));
}

export function setRunningTile(runningTile: Tile | null): void {
	useTileStore.setState({ runningTile });
}

export function getRunningTile(): Tile | null {
	return useTileStore.getState().runningTile;
}
