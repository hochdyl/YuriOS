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
	listener: (systemUpdate?: SystemUpdate) => void,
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
		getSystemUpdate().then(listener, (error) => {
			console.error(error);
			listener();
		}),
	);
}

async function getSystemUpdate(): Promise<SystemUpdate | undefined> {
	const status = ["org.freedesktop.systemd1.Service", "StatusText"];
	if (await busctl("get-property", ...UPDATE_SERVICE, ...status))
		return "preparing";
	const state = ["org.freedesktop.systemd1.Unit", "ActiveState"];
	if ((await busctl("get-property", ...UPDATE_SERVICE, ...state)) === "failed")
		return "preparationFailed";
	const versions = await sysupdate<string[]>("List", "t", INSTALLED);
	const next = versions.find(isNewer);
	if (!next) return undefined;
	const description = await sysupdate<string>(
		"Describe",
		"st",
		next,
		INSTALLED,
	);
	const { partial, pending, incomplete, contents }: VersionDescription =
		JSON.parse(description);
	if (partial || pending || incomplete) return undefined;
	return contents.some((part) => part["tries-left"] === 0)
		? "startFailed"
		: "ready";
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
