import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { globSync, readFileSync, renameSync, statfsSync } from "node:fs";
import path from "node:path";
import { before, beforeEach, test } from "node:test";
import { write } from "../tools/folder.ts";
import {
	getDefaultKernel,
	install,
	makeStick,
	STICK_VERSION,
	withDisks,
} from "./disk.ts";
import { machine, onAMachine, sh } from "./machine.ts";

const FIRST = `${STICK_VERSION}.1`;
const SECOND = `${STICK_VERSION}.2`;
const THIRD = "2027.01.02.1";

withDisks();
onAMachine();
let installed = "";
let root = "";
let github = "";
before(() => {
	installed = install(makeStick());
});

beforeEach(() => {
	root = machine.root;
	github = `${root}/srv/github`;
	setCurrentVersion(STICK_VERSION);
	sh(`
		cd ${root}
		sed --in-place 's,^Path=https://.*,Path=file:///srv/github/,' usr/lib/sysupdate.d/*
		mkdir srv dev proc sys run tmp boot disk
		mount --types tmpfs tmpfs disk
		cp --sparse=always ${installed} disk/raw
		disk=$(losetup --find --partscan --show disk/raw)
		trap 'losetup --detach $disk' EXIT
		mount --bind /dev dev
		mount --types proc proc proc
		mount --bind /sys sys
		mount --types tmpfs tmpfs run
		flock "$disk" mount "$disk"p1 boot
		mkdir run/systemd
		ln --symbolic "$disk"p6 run/systemd/volatile-root
	`);
});

test("an update installs the newest version for the next start", () => {
	const newest = `${STICK_VERSION}.10`;
	publish(`${STICK_VERSION}.9`);
	runUpdate();
	publish(newest);
	runUpdate();
	assert.deepEqual(getVersions(), [newest, STICK_VERSION]);
	assert.deepEqual(getKernels(), [
		getUntriedKernelName(newest),
		`yurios-${STICK_VERSION}.efi`,
	]);
	assert.equal(getDefaultKernel(`${root}/boot`), `yurios-${newest}.efi`);
});

test("the machine never starts a version older than the one in use", () => {
	publish("2026.12.22.1");
	runUpdate();
	assert.equal(
		getDefaultKernel(`${root}/boot`),
		`yurios-commit_1.${STICK_VERSION}.conf`,
	);
});

test("a version is downloaded only once", () => {
	publish(FIRST);
	runUpdate();
	keepOnlyTheList();
	runUpdate();
	assert.deepEqual(getVersions(), [FIRST, STICK_VERSION]);
});

test("an update works again once GitHub answers", () => {
	publish(FIRST);
	renameSync(github, `${root}/srv/away`);
	runUpdate(1);
	renameSync(`${root}/srv/away`, github);
	runUpdate();
	assert.deepEqual(getVersions(), [FIRST, STICK_VERSION]);
});

test("the machine never starts a damaged version", () => {
	publish(FIRST);
	sh(`echo damaged >> ${github}/yurios_${FIRST}.efi`);
	runUpdate(1);
	assert.deepEqual(getKernels(), [`yurios-${STICK_VERSION}.efi`]);
});

test("an interrupted download is finished at the next start", () => {
	publish(FIRST);
	interruptUpdate(`${root}/disk`, getFullSize(), "size=1G");
	assert.deepEqual(getVersions(), [FIRST, STICK_VERSION]);
	assert.deepEqual(getKernels(), [
		getUntriedKernelName(FIRST),
		`yurios-${STICK_VERSION}.efi`,
	]);
});

test("an interrupted installation is finished at the next start", () => {
	publish(FIRST);
	interruptUpdate(`${root}/boot`, "ro", "rw");
	assert.deepEqual(getVersions(), [FIRST, STICK_VERSION]);
	assert.deepEqual(getKernels(), [
		getUntriedKernelName(FIRST),
		`yurios-${STICK_VERSION}.efi`,
	]);
});

test("the version that works stays until another one does", () => {
	publish(FIRST);
	runUpdate();
	markAsFailed(FIRST);
	assert.equal(
		getDefaultKernel(`${root}/boot`),
		`yurios-commit_1.${STICK_VERSION}.conf`,
	);
	keepOnlyTheList();
	runUpdate();
	publish(SECOND);
	runUpdate();
	assert.deepEqual(getKernels(), [
		getUntriedKernelName(SECOND),
		`yurios-${STICK_VERSION}.efi`,
	]);
	markAsFailed(SECOND);
	publish(THIRD);
	runUpdate();
	assert.deepEqual(getVersions(), [THIRD, STICK_VERSION]);
	assert.deepEqual(getKernels(), [
		`yurios-${STICK_VERSION}.efi`,
		getUntriedKernelName(THIRD),
	]);
});

test("the version of the stick is replaced once a newer one works", () => {
	publish(FIRST);
	runUpdate();
	markAsWorking(FIRST);
	publish(SECOND);
	runUpdate();
	assert.deepEqual(getVersions(), [SECOND, FIRST]);
	assert.deepEqual(getKernels(), [
		`yurios-${FIRST}.efi`,
		getUntriedKernelName(SECOND),
	]);
	markAsFailed(SECOND);
	assert.equal(getDefaultKernel(`${root}/boot`), `yurios-${FIRST}.efi`);
});

test("the machine goes back by hand to the previous version", () => {
	publish(FIRST);
	runUpdate();
	markAsWorking(FIRST);
	assert.equal(getDefaultKernel(`${root}/boot`), `yurios-${FIRST}.efi`);
	sh(
		`chroot ${root} mv /boot/EFI/Linux/yurios-${FIRST}.efi /boot/EFI/Linux/yurios-${FIRST}+0-2.efi`,
	);
	assert.equal(
		getDefaultKernel(`${root}/boot`),
		`yurios-commit_1.${STICK_VERSION}.conf`,
	);
	setCurrentVersion(STICK_VERSION);
	keepOnlyTheList();
	runUpdate();
	publish(SECOND);
	runUpdate();
	assert.deepEqual(getVersions(), [SECOND, STICK_VERSION]);
});

function publish(version: string): void {
	sh(`
		rm --recursive --force ${github}
		mkdir ${github}
		cd ${github}
		head --bytes=1M /dev/urandom | zstd > yurios_${version}.usr-x86-64-verity.$(systemd-id128 new).raw.zst
		head --bytes=4M /dev/urandom | zstd > yurios_${version}.usr-x86-64.$(systemd-id128 new).raw.zst
		printf 'IMAGE_ID=yurios\nIMAGE_VERSION=${version}\n' > ../version
		ukify build --linux=/bin/sh --uname=1 --os-release=@../version --output=yurios_${version}.efi
		sha256sum --binary * > ../SHA256SUMS
		mv ../SHA256SUMS .
	`);
}

function runUpdate(exitCode = 0): void {
	const service = readFileSync(
		`${root}/usr/lib/systemd/system/yurios-update.service`,
		"utf8",
	);
	const commands = [...service.matchAll(/^ExecStart=(.+)$/gm)];
	const run = spawnSync(
		"chroot",
		[root, "sh", "-e", "-c", commands.map(([, command]) => command).join("\n")],
		{ encoding: "utf8" },
	);
	assert.equal(run.status, exitCode, run.stdout + run.stderr);
}

function interruptUpdate(mount: string, stop: string, go: string): void {
	sh(`mount --options remount,${stop} ${mount}`);
	runUpdate(1);
	sh(`mount --options remount,${go} ${mount}`);
	runUpdate();
}

function getFullSize(): string {
	sh("sync");
	const { blocks, bfree, bsize } = statfsSync(`${root}/disk`);
	return `size=${(blocks - bfree) * bsize}`;
}

function getVersions(): string[] {
	const list = "/usr/lib/systemd/systemd-sysupdate list --json=short";
	return JSON.parse(sh(`chroot ${root} ${list}`)).all;
}

function getKernels(): string[] {
	return globSync("{yurios,EFI/Linux}/*.efi", { cwd: `${root}/boot` })
		.map((file) => path.basename(file))
		.sort();
}

function keepOnlyTheList(): void {
	sh(`find ${github} -type f ! -name SHA256SUMS -delete`);
}

function getUntriedKernelName(version: string): string {
	return `yurios-${version}+2-0.efi`;
}

function markAsFailed(version: string): void {
	const folder = `${root}/boot/EFI/Linux`;
	renameSync(
		`${folder}/${getUntriedKernelName(version)}`,
		`${folder}/yurios-${version}+0-2.efi`,
	);
}

function markAsWorking(version: string): void {
	const folder = `${root}/boot/EFI/Linux`;
	renameSync(
		`${folder}/${getUntriedKernelName(version)}`,
		`${folder}/yurios-${version}.efi`,
	);
	setCurrentVersion(version);
}

function setCurrentVersion(version: string): void {
	write(
		`${root}/etc/os-release`,
		`IMAGE_ID=yurios\nIMAGE_VERSION=${version}\n`,
	);
}
