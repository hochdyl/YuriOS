import { type ChildProcess, spawn } from "node:child_process";
import { globSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import type { BluetoothDevice } from "@/client/lib/api";
import { listenToProgram, runProgram } from "./programs.ts";

const COMMAND_TIMEOUT = 30_000;
const SEARCH_SECONDS = 30;
const CHECK_DELAY = 1000;
const LIST_CHANGE =
	/(NEW|DEL)\S* (Controller|Device)|Device \S+ (Alias|Paired|Connected):/;
let scanProgram: ChildProcess | undefined;
let devicesBeforeRemoval = new Map<string, string>();

function bluetoothctl(...params: string[]) {
	return runProgram("bluetoothctl", params, COMMAND_TIMEOUT);
}

async function getDeviceNames(
	...filter: string[]
): Promise<Map<string, string>> {
	const { output } = await bluetoothctl("devices", ...filter);
	const lines = output.matchAll(/^Device ([0-9A-F:]{17}) (.+)$/gm);
	return new Map([...lines].map(([, address, name]) => [address, name]));
}

export async function getBluetoothDevices(
	adapters: string,
): Promise<BluetoothDevice[] | null> {
	if (!globSync(`${adapters}/*`).length) return null;
	const [names, paired, connected] = await Promise.all([
		getDeviceNames(),
		getDeviceNames("Paired"),
		getDeviceNames("Connected"),
	]);
	return [...new Map([...devicesBeforeRemoval, ...names])]
		.filter(([address, name]) => name !== address.replaceAll(":", "-"))
		.map(([address, name]) => ({
			address,
			name,
			paired: paired.has(address),
			connected: connected.has(address),
		}));
}

export async function startBluetoothScan(
	listener: (devices: BluetoothDevice[] | null) => void,
	adapters = "/sys/class/bluetooth",
): Promise<void> {
	stopBluetoothScan();
	const program = spawn("bluetoothctl");
	program.stdin.write("scan on\n");
	scanProgram = program;
	await listenToProgram(program, LIST_CHANGE, async () =>
		listener(await getBluetoothDevices(adapters)),
	);
}

export function stopBluetoothScan(): void {
	scanProgram?.kill();
}

export async function connectBluetoothDevice(
	address: string,
): Promise<boolean> {
	const connect = async () => {
		await bluetoothctl("trust", address);
		return bluetoothctl("connect", address);
	};
	if (await isListed(address, "Paired")) {
		const { output, programSucceeded } = await connect();
		if (!output.includes("key-missing")) {
			if (!programSucceeded) return false;
			await setTimeout(CHECK_DELAY);
			if (await isListed(address, "Connected")) return true;
		}
		devicesBeforeRemoval = await getDeviceNames("Paired");
		bluetoothctl("--timeout", `${SEARCH_SECONDS}`, "scan", "on");
		for (let second = 0; second < SEARCH_SECONDS; second++) {
			const isPaired = await isListed(address, "Paired");
			if (isPaired) await bluetoothctl("remove", address);
			if (!isPaired && (await isListed(address))) break;
			await setTimeout(CHECK_DELAY);
		}
	}
	const pairing = await bluetoothctl(
		"--agent",
		"NoInputNoOutput",
		"pair",
		address,
	);
	devicesBeforeRemoval.clear();
	return pairing.programSucceeded && (await connect()).programSucceeded;
}

async function isListed(
	address: string,
	...filter: string[]
): Promise<boolean> {
	return (await getDeviceNames(...filter)).has(address);
}
