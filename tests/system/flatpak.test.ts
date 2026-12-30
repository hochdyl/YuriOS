import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { PROGRESS_FILE } from "../../server/api/flathub.ts";
import { PROJECT } from "../tools/folder.ts";
import { getSetting, SYSTEM, sh } from "./machine.ts";

const FLATPAK_OPTIONS = "--no-deps --no-related";
const SERVICE = "mkosi.extra/usr/lib/systemd/system/yurios-flatpak.service";

test("the apps of the tiles are installed, then updated", () => {
	sh(`
		cd "$(mktemp --directory)"
		cp --recursive ${PROJECT}/client ${PROJECT}/server ${PROJECT}/package.json .
		mkdir dist
		ln --symbolic /usr/bin/true npm
		PATH=$PWD:$PATH DESTDIR= sh ${SYSTEM}/mkosi.build.chroot
	`);
	runService();
	const apps = globSync(`${PROJECT}/client/app/*/tile.tsx`)
		.map((tile) => readFileSync(tile, "utf8"))
		.filter((code) => code.includes("extends FlathubTile"))
		.map((code) => /appId = "(.+)"/.exec(code)?.[1]);
	assert.notEqual(apps.length, 0);
	for (const app of apps) {
		const newest = sh(`flatpak info --show-commit ${app}`);
		const previous = sh(`flatpak remote-info --show-parent flathub ${app}`);
		sh(`flatpak update -y ${FLATPAK_OPTIONS} --commit=${previous} ${app}`);
		runService();
		assert.equal(sh(`flatpak info --show-commit ${app}`), newest);
	}
});

test("YuriOS reads the progress where the service writes it", () => {
	assert.equal(
		getSetting(SERVICE, "StandardOutput"),
		`truncate:${PROGRESS_FILE}`,
	);
});

function runService(): void {
	const service = readFileSync(`${SYSTEM}/${SERVICE}`, "utf8");
	for (const [, command] of service.matchAll(/^ExecStart=(.+)$/gm))
		sh(`${command} ${FLATPAK_OPTIONS}`);
}
