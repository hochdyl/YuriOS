import { expect } from "@playwright/test";
import {
	getIpAddress,
	getSystemInfo,
	watchIpAddress,
} from "@/server/api/system-info";
import { write } from "@/tests/tools/folder";
import { test } from "@/tests/tools/unit";

const createNetwork = (address: string, internal = false) => ({
	address,
	internal,
	family: "IPv4" as const,
	netmask: "255.255.255.0",
	mac: "00:00:00:00:00:00",
	cidr: null,
});
const LOOPBACK = { lo: [createNetwork("127.0.0.1", true)] };

const createPartition = (
	partlabel: string,
	parttypename: string,
	size: number,
) => ({
	partlabel,
	parttypename,
	size,
});
const STICK = {
	size: 64e9,
	children: [createPartition("esp", "EFI System", 2e9)],
};
const createYuriOSPartitions = (...versions: string[]) => [
	createPartition("esp", "EFI System", 1e9),
	...versions.flatMap((name) => [
		createPartition(`${name}_verity`, "Linux /usr verity (x86-64)", 6e7),
		createPartition(name, "Linux /usr (x86-64)", 5e9),
	]),
	{
		...createPartition("yurios-data", "Linux root (x86-64)", 489e9),
		fsused: 88e9,
		fsavail: 390e9,
	},
];
const createLsblk = (...blockdevices: object[]) =>
	`echo '${JSON.stringify({ blockdevices })}'`;

test.describe("while the network changes", () => {
	const ip = `[ "$*" = "-4 monitor address" ] || exit
until [ -e change ]; do sleep 0.1; done; echo inet`;
	test.use({ programs: { ip } });

	test("the IP address is sent at first, then at each change", async ({
		computer,
	}) => {
		const received: (string | null)[] = [];
		watchIpAddress((ipAddress) => received.push(ipAddress));
		expect(received).toEqual([getIpAddress()]);
		write(`${computer.folder}/change`);
		await expect.poll(() => received).toEqual([getIpAddress(), getIpAddress()]);
	});
});

test("the IP address is the one of the local network", () => {
	const ipv6 = {
		...createNetwork("fe80::1"),
		family: "IPv6" as const,
		scopeid: 2,
	};
	const networks = { ...LOOPBACK, eth0: [ipv6, createNetwork("192.168.1.20")] };
	expect(getIpAddress(networks)).toBe("192.168.1.20");
});

test("there is no IP address without a network", () => {
	expect(getIpAddress(LOOPBACK)).toBeNull();
});

test.describe("on the machine", () => {
	const disk = { size: 500e9, children: createYuriOSPartitions("_empty") };
	test.use({ programs: { lsblk: createLsblk({ size: 1e9 }, STICK, disk) } });

	test("the disk is the one of YuriOS, not the USB stick", async () => {
		expect((await getSystemInfo()).disk).toEqual({
			totalSize: 500e9,
			bootSize: 1e9,
			systemVersions: [{ name: "next", size: 5e9 }],
			dataSize: 88e9,
			freeSize: 390e9,
		});
	});

	test("YuriOS knows the version in use", async () => {
		process.env.IMAGE_VERSION = "2026.12.23.9";
		expect((await getSystemInfo()).version).toBe("2026.12.23.9");
	});
});

for (const [name, other, ...versions] of [
	["after the installation", "next", "yurios_2026.12.23.9", "_empty"],
	[
		"once a new one is ready",
		"next",
		"yurios_2026.12.23.10",
		"yurios_2026.12.23.9",
	],
	["before an update", "previous", "yurios_2026.12.23", "yurios_2026.12.23.9"],
] as const)
	test.describe(`the versions on the disk, ${name}`, () => {
		const disk = { size: 500e9, children: createYuriOSPartitions(...versions) };
		test.use({ programs: { lsblk: createLsblk(disk) } });

		test("start with the current one", async () => {
			process.env.IMAGE_VERSION = "2026.12.23.9";
			expect((await getSystemInfo()).disk?.systemVersions).toEqual([
				{ name: "current", size: 5e9 },
				{ name: other, size: 5e9 },
			]);
		});
	});

test.describe("outside the machine", () => {
	test.use({ programs: { lsblk: createLsblk(STICK) } });

	test("there is no disk", async () => {
		expect((await getSystemInfo()).disk).toBeUndefined();
	});
});
