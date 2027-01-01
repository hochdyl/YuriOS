import { execFile, spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { promisify } from "node:util";
import type { SystemUpdate } from "@/client/lib/api";
import { listenToProgram } from "./programs.ts";

const SYSUPDATE_TARGET = [
	"org.freedesktop.sysupdate1",
	"/org/freedesktop/sysupdate1/target/host",
	"org.freedesktop.sysupdate1.Target",
];
const INSTALLED = "1";
const TRANSFERS = ["usr-verity", "usr", "uki"];
const DOWNLOAD_SHARE = 0.8;
const UPDATE_SERVICE = [
	"org.freedesktop.systemd1",
	"/org/freedesktop/systemd1/unit/yurios_2dupdate_2eservice",
];

type VersionDescription = {
	partial: boolean;
	pending: boolean;
	incomplete: boolean;
	contents: { "tries-left"?: number }[];
};

export function confirmUiReady(): void {
	writeFileSync(`${process.env.RUNTIME_DIRECTORY}/ui-ready`, "");
}

export async function watchSystemUpdate(
	listener: (
		systemUpdate: SystemUpdate | null,
		preparationProgress?: number,
	) => void,
): Promise<void> {
	const [service, object] = UPDATE_SERVICE;
	const program = spawn("gdbus", [
		"monitor",
		"--system",
		"--dest",
		service,
		"--object-path",
		object,
	]);
	await listenToProgram(program, /PropertiesChanged/, () =>
		getSystemUpdate().then(
			(update) => listener(...update),
			(error) => {
				console.error(error);
				listener(null);
			},
		),
	);
}

async function getSystemUpdate(): Promise<
	[systemUpdate: SystemUpdate | null, preparationProgress?: number]
> {
	const status = ["org.freedesktop.systemd1.Service", "StatusText"];
	const statusText = await busctl<string>(
		"get-property",
		...UPDATE_SERVICE,
		...status,
	);
	if (statusText) return ["preparing", getPreparationProgress(statusText)];
	const state = ["org.freedesktop.systemd1.Unit", "ActiveState"];
	if ((await busctl("get-property", ...UPDATE_SERVICE, ...state)) === "failed")
		return ["preparationFailed"];
	const versions = await sysupdate<string[]>("List", "t", INSTALLED);
	const next = versions.find(isNewer);
	if (!next) return [null];
	const description = await sysupdate<string>(
		"Describe",
		"st",
		next,
		INSTALLED,
	);
	const { partial, pending, incomplete, contents }: VersionDescription =
		JSON.parse(description);
	if (partial || pending || incomplete) return [null];
	return contents.some((part) => part["tries-left"] === 0)
		? ["startFailed"]
		: ["ready"];
}

function getPreparationProgress(statusText: string): number | undefined {
	if (statusText.startsWith("Install")) return 1;
	const percent = Number(statusText.match(/(\d+)% complete/)?.[1]);
	const transferProgress =
		(percent / 100) * TRANSFERS.length - TRANSFERS.indexOf("usr");
	return transferProgress > 0
		? Math.min(transferProgress / DOWNLOAD_SHARE, 1)
		: undefined;
}

export function isNewer(version: string): boolean {
	const inUse = process.env.IMAGE_VERSION ?? "";
	return version.localeCompare(inUse, "en", { numeric: true }) > 0;
}

async function sysupdate<Data>(...params: string[]): Promise<Data> {
	const [answer] = await busctl<[Data]>("call", ...SYSUPDATE_TARGET, ...params);
	return answer;
}

async function busctl<Data>(...params: string[]): Promise<Data> {
	const { stdout } = await promisify(execFile)("busctl", [
		"--json=short",
		...params,
	]);
	return JSON.parse(stdout).data;
}
