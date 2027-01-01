import { setTimeout } from "node:timers/promises";
import { runProgram } from "./programs.ts";

const MODE_CHANGE_DURATION = 3000;

type Screen = {
	name: string;
	modes: { width: number; height: number; refresh: number; current: boolean }[];
};

export async function fitScreen(): Promise<void> {
	const { output } = await runProgram("wlr-randr", ["--json"]);
	const [{ name, modes }]: Screen[] = JSON.parse(output);
	const [{ width, height, refresh }] = modes.filter((mode) => mode.current);
	const refreshRates = modes
		.filter((mode) => mode.width === width && mode.height === height)
		.map((mode) => mode.refresh);
	const fastestRefresh = Math.max(...refreshRates);
	await runProgram("wlr-randr", [
		`--output=${name}`,
		`--mode=${width}x${height}@${fastestRefresh}Hz`,
		`--scale=${height / 1080}`,
	]);
	if (fastestRefresh > refresh) await setTimeout(MODE_CHANGE_DURATION);
}
