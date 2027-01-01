import { type ChildProcess, spawn } from "node:child_process";
import { runProgram } from "./programs.ts";

const OPENING_DURATION = 5000;
const CLOSING_DURATION = 5000;
const CHECK_DELAY = 1000;
let runningApp: ChildProcess | undefined;

export function runCommand(command: string): Promise<boolean> {
	const startTime = performance.now();
	return new Promise((resolve) => {
		runningApp = spawn(command, {
			shell: true,
			detached: true,
			stdio: "inherit",
			env: { ...process.env, LANGUAGE: "fr" },
		});
		runningApp.on("close", (code) => {
			if (!runningApp) return resolve(true);
			runningApp = undefined;
			if (code !== 0) console.error(`${command} exited with code ${code}`);
			resolve(code === 0 || performance.now() - startTime >= OPENING_DURATION);
		});
	});
}

export function stopCommand(): void {
	if (!runningApp?.pid) return;
	const processGroup = -runningApp.pid;
	runningApp = undefined;
	process.kill(processGroup);
	setTimeout(() => {
		try {
			process.kill(processGroup, "SIGKILL");
		} catch {}
	}, CLOSING_DURATION);
}

export async function openLink(appId: string, link: string): Promise<void> {
	const { programSucceeded, errorOutput } = await runProgram("gapplication", [
		"launch",
		appId,
		link,
	]);
	if (!programSucceeded) console.error(errorOutput);
}

export async function waitWhileSystemStops(): Promise<void> {
	const { output } = await runProgram("systemctl", ["is-system-running"]);
	if (output.trim() !== "stopping") return;
	await new Promise((resolve) => setTimeout(resolve, CHECK_DELAY));
	return waitWhileSystemStops();
}
