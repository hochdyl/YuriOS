import { once } from "node:events";
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { runProgram } from "./programs.ts";

export const PROGRESS_FILE = "/run/yurios-flatpak";

export async function watchAppInstallProgress(
	appId: string,
	listener: (progress: number) => void,
	file = PROGRESS_FILE,
): Promise<void> {
	const watcher = watch(path.dirname(file));
	const nextChange = once(watcher, "change");
	const progress = await getAppInstallProgress(appId, file);
	listener(progress);
	if (progress === 1) return watcher.close();
	await nextChange;
	watcher.close();
	return watchAppInstallProgress(appId, listener, file);
}

async function getAppInstallProgress(
	appId: string,
	file: string,
): Promise<number> {
	const { programSucceeded: isInstalled } = await runProgram("flatpak", [
		"info",
		appId,
	]);
	if (isInstalled) return 1;
	const output = await readFile(file, "utf8").catch(() => "");
	const lastLine = output.trim().split("\n").at(-1) ?? "";
	const [, appStep] = output.match(`(\\d+)\\.\\s+${appId}\\s`) ?? [];
	const [, step = 1] = lastLine.match(/(\d+)\/\d+…/) ?? [];
	const [, percent = 0] = lastLine.match(/(\d+)%/) ?? [];
	if (!appStep) return 0;
	const progress = (Number(step) - 1 + Number(percent) / 100) / Number(appStep);
	return Math.min(progress, 0.99);
}
