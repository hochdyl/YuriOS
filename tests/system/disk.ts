import { mkdtempSync } from "node:fs";
import { after, before } from "node:test";
import { createFolder } from "../tools/folder.ts";
import {
	getSetting,
	INSTALLER_OPTIONS,
	SYSTEM,
	sh,
	YURIOS_OPTIONS,
} from "./machine.ts";

export const STICK_VERSION = "2026.12.23";
let folder = "";

export function withDisks(): void {
	before(() => {
		folder = createFolder();
		sh(`mount --types tmpfs tmpfs ${folder}`);
	});
	after(() => sh(`umount --recursive --lazy ${folder}`));
}

export function makeStick(): string {
	const kernel = getSetting("mkosi.conf", "UnifiedKernelImageFormat")
		.replace("%i", "yurios")
		.replace("%v", STICK_VERSION);
	const profile = getSetting("mkosi.uki-profiles/install.conf", "Profile");
	sh(`
		cd ${folder}
		mkdir --parents files/boot/EFI/Linux
		cp --recursive ${SYSTEM}/mkosi.extra/* files
		for folder in /usr/*; do mkdir --parents "files$folder"; done
		printf 'IMAGE_ID=yurios\nIMAGE_VERSION=${STICK_VERSION}\n' > files/usr/lib/os-release
		echo kernel > linux
		ukify build --profile='${profile}' --cmdline='${INSTALLER_OPTIONS}' --output=install.efi
		ukify build --linux=linux --uname=1 --cmdline='${YURIOS_OPTIONS}' --os-release=@files/usr/lib/os-release \\
			--join-profile=install.efi --output=files/boot/EFI/Linux/${kernel}.efi
		cp --recursive ${SYSTEM}/mkosi.repart .
		sed --in-place 's/^Format=erofs/Format=ext4/; s/^Minimize=yes/Minimize=guess/' mkosi.repart/*
		systemd-repart --offline=yes --empty=create --size=auto --dry-run=no --definitions=mkosi.repart --root=files \\
			--json=short stick.raw > parts
		sed --regexp-extended 's/.*"roothash":"([0-9a-f]+)".*/\\1/' parts > stick.usrhash
	`);
	return `${folder}/stick.raw`;
}

export function mountDisk(disk: string): string {
	const root = mkdtempSync(`${folder}/root-`);
	sh(`
		systemd-dissect --mount ${disk} ${root}
		cd ${root}
		for folder in /usr/*; do mount --types overlay overlay --options "lowerdir=.$folder:$folder" ".$folder"; done
		cp --no-dereference /bin /lib* /sbin .
		mkdir --parents dev proc run sys tmp
		mount --bind /dev dev
		mount --types proc proc proc
		mount --bind /sys sys
		mount --types tmpfs tmpfs run
	`);
	return root;
}

export function getDefaultKernel(partition: string): string {
	const kernels = sh(`bootctl list --json=short --esp-path=${partition}`);
	return JSON.parse(kernels).find(
		(kernel: { isDefault: boolean }) => kernel.isDefault,
	).id;
}

export function install(stick: string): string {
	const installer = getSetting(
		"mkosi.extra/usr/lib/systemd/system/systemd-sysinstall.service.d/yurios.conf",
		"ExecStart",
	);
	sh(`
		cd ${mountDisk(stick)}
		truncate --size=64G ${folder}/disk.raw
		echo size=1G | sfdisk --label=gpt ${folder}/disk.raw
		disk=$(losetup --find --show ${folder}/disk.raw)
		trap 'losetup --detach $disk' EXIT
		printf '%s\\nyes\\n' "$disk" | chroot . ${installer} --variables=no --reboot=no --kernel=/$(ls efi/EFI/Linux/*)
		systemd-repart --dry-run=no --definitions=${SYSTEM}/mkosi.extra/usr/lib/repart.d "$disk"
	`);
	return `${folder}/disk.raw`;
}
