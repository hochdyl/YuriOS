import { type ChildProcess, spawn } from "node:child_process";
import { globSync } from "node:fs";
import type { WifiConnectionResult, WifiNetwork } from "@/client/lib/api";
import { listenToProgram, runProgram } from "./programs.ts";

const LIST_CHANGE = /AccessPoints|LastScan|'Connections'|Active.StateChanged/;
let scanProgram: ChildProcess | undefined;

function nmcli(...params: string[]) {
	return runProgram("nmcli", ["--terse", "--escape", "no", ...params]);
}

export async function getWifiNetworks(
	cards = "/sys/class/ieee80211",
): Promise<WifiNetwork[] | null> {
	if (!globSync(`${cards}/*`).length) return null;
	const [wifiList, connections] = await Promise.all([
		nmcli("--fields=SECURITY,SSID", "device", "wifi", "list", "--rescan", "no"),
		nmcli("--fields=TYPE,STATE,NAME", "connection", "show"),
	]);
	const connectionStates = new Map(
		[...connections.output.matchAll(/^802-11-wireless:(.*?):(.+)$/gm)].map(
			([, state, name]) => [name, state],
		),
	);
	const networks = new Map(
		[...wifiList.output.matchAll(/^(.*?):(.+)$/gm)].map(
			([, security, name]) => [
				name,
				{
					name,
					secured: security !== "",
					saved: connectionStates.has(name),
					connected: connectionStates.get(name) === "activated",
				},
			],
		),
	);
	return [...networks.values()];
}

export async function startWifiScan(
	listener: (networks: WifiNetwork[] | null) => void,
	cards?: string,
): Promise<void> {
	stopWifiScan();
	const program = spawn("gdbus", [
		"monitor",
		"--system",
		"--dest",
		"org.freedesktop.NetworkManager",
	]);
	scanProgram = program;
	await listenToProgram(program, LIST_CHANGE, async () => {
		nmcli("device", "wifi", "rescan");
		listener(await getWifiNetworks(cards));
	});
}

export function stopWifiScan(): void {
	scanProgram?.kill();
}

export async function connectWifiNetwork(
	name: string,
	password?: string,
): Promise<WifiConnectionResult> {
	const passwordParams = password === undefined ? [] : ["password", password];
	const { errorOutput, programSucceeded } = await nmcli(
		"device",
		"wifi",
		"connect",
		name,
		...passwordParams,
	);
	if (programSucceeded) return "connected";
	if (!errorOutput.includes("Secrets were required")) return "failed";
	await nmcli("connection", "delete", "id", name);
	return "wrongPassword";
}
