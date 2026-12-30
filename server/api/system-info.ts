import { spawn } from "node:child_process";
import os from "node:os";
import type { Disk, SystemInfo } from "@/client/lib/api";
import { listenToProgram, runProgram } from "./programs.ts";
import { isNewer } from "./update.ts";

type LsblkDisk = {
	size: number;
	children?: {
		size: number;
		partlabel: string;
		parttypename: string;
		fsused: number;
		fsavail: number;
	}[];
};

export async function getSystemInfo(): Promise<SystemInfo> {
	return {
		version: process.env.IMAGE_VERSION,
		kernel: os.release(),
		disk: await getDisk(),
	};
}

export async function watchIpAddress(
	listener: (ipAddress: string | null) => void,
): Promise<void> {
	const program = spawn("ip", ["-4", "monitor", "address"]);
	await listenToProgram(program, /inet/, async () => listener(getIpAddress()));
}

export function getIpAddress(networks = os.networkInterfaces()): string | null {
	const localNetwork = Object.values(networks)
		.flat()
		.find((network) => network?.family === "IPv4" && !network.internal);
	return localNetwork?.address ?? null;
}

async function getDisk(): Promise<Disk | undefined> {
	const { output } = await runProgram("lsblk", [
		"--json",
		"--bytes",
		"--tree",
		"--output",
		"SIZE,PARTLABEL,PARTTYPENAME,FSUSED,FSAVAIL",
	]);
	const disks: LsblkDisk[] = JSON.parse(output).blockdevices;
	for (const { size, children: partitions = [] } of disks) {
		const boot = partitions.find(({ partlabel }) => partlabel === "esp");
		const data = partitions.find(
			({ partlabel }) => partlabel === "yurios-data",
		);
		if (!boot || !data) continue;
		return {
			totalSize: size,
			freeSize: data.fsavail,
			bootSize: boot.size,
			systemVersions: partitions
				.filter(({ parttypename }) => parttypename.startsWith("Linux /usr ("))
				.map(({ partlabel, size }) => ({
					name: getVersionName(partlabel),
					size,
				}))
				.sort(({ name }) => (name === "current" ? -1 : 1)),
			dataSize: data.fsused,
		};
	}
}

function getVersionName(
	partitionLabel: string,
): Disk["systemVersions"][number]["name"] {
	const version = partitionLabel.replace("yurios_", "");
	if (version === process.env.IMAGE_VERSION) return "current";
	return version === "_empty" || isNewer(version) ? "next" : "previous";
}
