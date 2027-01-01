import { spawnSync } from "node:child_process";
import { open } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { expect } from "@playwright/test";
import type { SystemUpdate } from "@/client/lib/api";
import { watchSystemUpdate } from "@/server/api/update";
import { write } from "@/tests/tools/folder";
import { test } from "@/tests/tools/unit";

const [OLD, NOW, NEW] = ["2026.12.22.1", "2026.12.23.9", "2026.12.23.10"];

test.use({
	programs: {
		gdbus: `
[ "$*" = "monitor --system --dest org.freedesktop.systemd1 --object-path /org/freedesktop/systemd1/unit/yurios_2dupdate_2eservice" ] || exec > /dev/null
cat signals`,
		busctl: `shift 5; cat "$*.json"`,
	},
});

let folder = "";
test.beforeEach(({ computer }) => {
	folder = computer.folder;
	process.env.IMAGE_VERSION = NOW;
	writeStatus("");
});

function writeVersions(others: Record<string, object>): void {
	const versions = { [NOW]: {}, ...others };
	const list = { data: [Object.keys(versions)] };
	write(`${folder}/List t 1.json`, JSON.stringify(list));
	for (const [version, change] of Object.entries(versions)) {
		const description = {
			partial: false,
			pending: false,
			incomplete: false,
			contents: [],
			...change,
		};
		const answer = { data: [JSON.stringify(description)] };
		write(`${folder}/Describe st ${version} 1.json`, JSON.stringify(answer));
	}
}

function writeStatus(text: string, state = "active"): void {
	write(`${folder}/StatusText.json`, JSON.stringify({ data: text }));
	write(`${folder}/ActiveState.json`, JSON.stringify({ data: state }));
}

const getFirstSystemUpdate = () =>
	new Promise<SystemUpdate | null>(watchSystemUpdate);

test("a new version is ready, or did not start", async () => {
	writeVersions({ [NEW]: { contents: [{}, { "tries-left": 2 }] } });
	expect(await getFirstSystemUpdate()).toBe("ready");
	writeVersions({ [NEW]: { contents: [{}, { "tries-left": 0 }] } });
	expect(await getFirstSystemUpdate()).toBe("startFailed");
});

test("the preparation fails only after the last try", async () => {
	writeVersions({});
	writeStatus("", "activating");
	expect(await getFirstSystemUpdate()).toBeNull();
	writeStatus("", "failed");
	expect(await getFirstSystemUpdate()).toBe("preparationFailed");
});

test("an older version is ignored", async ({ computer }) => {
	writeVersions({ [OLD]: { contents: [{}, { "tries-left": 0 }] } });
	expect(await getFirstSystemUpdate()).toBeNull();
	expect(computer.errors).toEqual([]);
});

test("an incomplete version is ignored", async () => {
	for (const reason of ["partial", "pending", "incomplete"]) {
		writeVersions({ [NEW]: { [reason]: true } });
		expect(await getFirstSystemUpdate(), reason).toBeNull();
	}
});

test("there is no update outside the machine", async ({ computer }) => {
	expect(await getFirstSystemUpdate()).toBeNull();
	expect(computer.errors).toHaveLength(1);
});

test("the progress of a preparation follows its biggest download", async () => {
	for (const [status, progress] of [
		[`Updating to '${NEW}'`, undefined],
		[`Updating to '${NEW}' (33% complete)`, undefined],
		[`Updating to '${NEW}' (50% complete)`, 0.625],
		[`Updating to '${NEW}' (60% complete)`, expect.closeTo(1)],
		[`Updating to '${NEW}' (67% complete)`, 1],
		[`Installing '${NEW}'`, 1],
		[`Installed '${NEW}'`, 1],
	]) {
		writeStatus(`${status}.`);
		const received = await new Promise((resolve) =>
			watchSystemUpdate((...update) => resolve(update)),
		);
		expect(received).toEqual(["preparing", progress]);
	}
});

test("a version is prepared, then ready", async () => {
	spawnSync("mkfifo", [`${folder}/signals`]);
	writeStatus(`Updating to '${NEW}'.`);
	const received: (SystemUpdate | null)[] = [];
	const end = watchSystemUpdate((systemUpdate) => received.push(systemUpdate));
	const signals = await open(`${folder}/signals`, "w");
	await expect.poll(() => received).toEqual(["preparing"]);
	writeStatus("");
	writeVersions({ [NEW]: { contents: [{}, { "tries-left": 2 }] } });
	await signals.write("The name org.freedesktop.systemd1 is owned by :1.1\n");
	await setTimeout(100);
	expect(received).toEqual(["preparing"]);
	await signals.write(
		"/org/freedesktop/systemd1/unit/yurios_2dupdate_2eservice: org.freedesktop.DBus.Properties.PropertiesChanged ('org.freedesktop.systemd1.Service', {'StatusText': <''>}, @as [])\n",
	);
	await expect.poll(() => received).toEqual(["preparing", "ready"]);
	await signals.close();
	await end;
});
