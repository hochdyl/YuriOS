import { runProgram } from "./programs.ts";

type Screen = {
	name: string;
	modes: { width: number; height: number; refresh: number; current: boolean }[];
};

export async function fitScreen(): Promise<void> {
	const { output } = await runProgram("wlr-randr", ["--json"]);
	const [{ name, modes }]: Screen[] = JSON.parse(output);
	const [{ width, height }] = modes.filter((mode) => mode.current);
	const refreshRates = modes
		.filter((mode) => mode.width === width && mode.height === height)
		.map((mode) => mode.refresh);
	await runProgram("wlr-randr", [
		`--output=${name}`,
		`--mode=${width}x${height}@${Math.max(...refreshRates)}Hz`,
		`--scale=${height / 1080}`,
	]);
}
