import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readlinkSync } from "node:fs";
import { before, test } from "node:test";
import { getSystemInfo } from "../../server/api/system-info.ts";
import { writeProgram } from "../tools/folder.ts";
import {
	getDefaultKernel,
	install,
	makeStick,
	mountDisk,
	STICK_VERSION,
	withDisks,
} from "./disk.ts";
import {
	boot,
	INSTALLER_OPTIONS,
	machine,
	onAMachine,
	sh,
	YURIOS_OPTIONS,
} from "./machine.ts";

withDisks();
onAMachine();
let stick = "";
before(() => {
	stick = makeStick();
});

test("the USB stick starts the installer", () => {
	assert.equal(
		getDefaultKernel(`${mountDisk(stick)}/efi`),
		`yurios-${STICK_VERSION}.efi@install`,
	);
});

test("the installer opens by itself", () => {
	writeProgram(
		`${machine.root}/usr/bin/systemd-sysinstall`,
		"echo opened > /installer\nsystemctl poweroff",
	);
	boot(INSTALLER_OPTIONS);
	assert.equal(readFileSync(`${machine.root}/installer`, "utf8"), "opened\n");
});

test("/ is in memory, and the USB stick is not divided", () => {
	const initrd = generateUnits("1");
	assert.match(
		readFileSync(`${initrd}/sysroot.mount`, "utf8"),
		/^Type=tmpfs$/m,
	);
	assert.equal(readlinkSync(`${initrd}/systemd-repart.service`), "/dev/null");
	const system = generateUnits("0");
	assert.equal(readlinkSync(`${system}/systemd-repart.service`), "/dev/null");
});

test("/usr comes from the disk that started", () => {
	for (const options of [YURIOS_OPTIONS, INSTALLER_OPTIONS]) {
		const folder = generateUnits("1", options);
		assert.deepEqual(
			readFileSync(`${folder}/systemd-veritysetup@usr.service`, "utf8").match(
				/(?<=')\/dev\/[^']+/g,
			),
			[
				"/dev/disk/by-designator/usr-verity-data",
				"/dev/disk/by-designator/usr-verity",
			],
		);
	}
});

test("YuriOS takes the whole disk, with room for the next version", async () => {
	const disk = install(stick);
	const { partitions } = JSON.parse(sh(`sfdisk --json ${disk}`)).partitiontable;
	assert.deepEqual(
		partitions.map((part: { name: string; size: number }) => [
			part.name,
			Math.floor(part.size / 2048),
		]),
		[
			["esp", 1024],
			[`yurios_${STICK_VERSION}_verity`, 64],
			[`yurios_${STICK_VERSION}`, 5120],
			["_empty", 64],
			["_empty", 5120],
			["yurios-data", 54142],
		],
	);
	assert.equal(
		getDefaultKernel(`${mountDisk(disk)}/efi`),
		`yurios-commit_1.${STICK_VERSION}.conf`,
	);

	writeProgram(
		`${machine.root}/lsblk`,
		`exec /usr/bin/lsblk --properties-by blkid "$@" $(losetup --noheadings --output NAME --associated ${disk})`,
	);
	process.env.PATH = `${machine.root}:${process.env.PATH}`;
	process.env.IMAGE_VERSION = STICK_VERSION;
	const { disk: diskOfYuriOS } = await getSystemInfo();
	assert.ok(diskOfYuriOS);
	const { dataSize, freeSize, ...rest } = diskOfYuriOS;
	const GB = 2 ** 30;
	assert.deepEqual(rest, {
		totalSize: 64 * GB,
		bootSize: GB,
		systemVersions: [
			{ name: "current", size: 5 * GB },
			{ name: "next", size: 5 * GB },
		],
	});
	assert.ok(dataSize > 0 && freeSize > 50 * GB);
});

function generateUnits(inInitrd: string, options = INSTALLER_OPTIONS): string {
	const folder = mkdtempSync(`${machine.root}/units-`);
	const env = {
		SYSTEMD_IN_INITRD: inInitrd,
		SYSTEMD_PROC_CMDLINE: `usrhash=${"0".repeat(64)} ${options}`,
	};
	for (const name of ["debug", "fstab", "veritysetup"])
		execFileSync(
			`/usr/lib/systemd/system-generators/systemd-${name}-generator`,
			[folder, folder, folder],
			{ env },
		);
	return folder;
}
