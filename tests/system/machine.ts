import {
	execFileSync,
	type SpawnSyncReturns,
	spawnSync,
} from "node:child_process";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach } from "node:test";
import { createFolder, PROJECT } from "../tools/folder.ts";

export const SYSTEM = `${PROJECT}/system`;
export const machine = { root: "" };

export const YURIOS_OPTIONS = getSetting("mkosi.conf", "KernelCommandLine");
export const INSTALLER_OPTIONS = `${YURIOS_OPTIONS} ${getSetting("mkosi.uki-profiles/install.conf", "Cmdline")}`;

export function getSetting(file: string, name: string): string {
	const text = readFileSync(`${SYSTEM}/${file}`, "utf8");
	const lines = [...text.matchAll(new RegExp(`^${name}=(.+)$`, "gm"))];
	return lines.map((line) => line[1]).join(" ");
}

export function sh(commands: string): string {
	return execFileSync("sh", ["-e", "-c", commands], {
		encoding: "utf8",
		stdio: "pipe",
	}).trim();
}

export function onAMachine(): void {
	const processGroup = `/sys/fs/cgroup/${process.pid}`;
	sh(
		`mkdir ${processGroup} && echo ${process.pid} > ${processGroup}/cgroup.procs`,
	);
	beforeEach(() => {
		machine.root = createFolder();
		sh(`
			mount --types tmpfs --options mode=755 tmpfs ${machine.root}
			cd ${machine.root}
			mkdir usr written work
			mount --types overlay --options "lowerdir=${SYSTEM}/mkosi.extra/usr:/usr,upperdir=$PWD/written,workdir=$PWD/work" overlay usr
			cp --no-dereference /bin /lib* /sbin .
		`);
	});
	afterEach(() => sh(`umount --recursive --lazy ${machine.root}`));
}

export function boot(options: string): SpawnSyncReturns<string> {
	const nspawn = [
		"--boot",
		`--directory=${machine.root}`,
		"--register=no",
		"--keep-unit",
		"--private-network",
		"--link-journal=no",
	];
	return spawnSync("systemd-nspawn", [...nspawn, ...options.split(" ")], {
		encoding: "utf8",
		timeout: 30_000,
		killSignal: "SIGKILL",
	});
}
