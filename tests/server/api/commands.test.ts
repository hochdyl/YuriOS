import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import {
	openLink,
	runCommand,
	stopCommand,
	waitWhileSystemStops,
} from "@/server/api/commands";
import { write } from "@/tests/tools/folder";
import { test } from "@/tests/tools/unit";

test("an app that closes normally did open", async ({ computer }) => {
	expect(await runCommand("true")).toBe(true);
	expect(computer.errors).toEqual([]);
});

for (const [seconds, opened] of [
	[4.9, false],
	[5, true],
] as const) {
	test(`an app that fails after ${seconds} s ${opened ? "did open" : "did not open"}`, async ({
		computer,
	}) => {
		const { now } = performance;
		performance.now = () => 1000;
		const end = runCommand("false");
		performance.now = () => 1000 + 1000 * seconds;
		expect(await end).toBe(opened);
		performance.now = now;
		expect(computer.errors).toEqual(["false exited with code 1"]);
	});
}

test.describe("openLink", () => {
	test.use({ programs: { gapplication: 'echo "$*" > calls' } });

	test("an open app receives a link", async ({ computer }) => {
		await openLink("com.stremio.Stremio", "stremio:///search?search=a+b");
		expect(readFileSync(`${computer.folder}/calls`, "utf8")).toBe(
			"launch com.stremio.Stremio stremio:///search?search=a+b\n",
		);
	});
});

test.describe("when an app refuses a link", () => {
	test.use({ programs: { gapplication: "echo Call failed >&2; exit 1" } });

	test("the journal says why", async ({ computer }) => {
		await openLink("com.stremio.Stremio", "stremio:///");
		expect(computer.errors).toEqual(["Call failed\n"]);
	});
});

test("an app opens in French", async () => {
	expect(await runCommand('[ "$LANGUAGE" = fr ]')).toBe(true);
});

test.describe("stopCommand", () => {
	const script = "echo $$ > pid; sleep 60";
	test.use({ programs: { movies: script, frozen: `trap "" TERM; ${script}` } });

	async function start(app: string, folder: string) {
		write(`${folder}/pid`);
		const end = runCommand(`${app}; true`);
		const getPid = () => Number(readFileSync(`${folder}/pid`));
		await expect.poll(getPid).toBeGreaterThan(0);
		return { end, pid: getPid() };
	}

	function isRunning(pid: number): boolean {
		try {
			return process.kill(pid, 0);
		} catch {
			return false;
		}
	}

	test("closes the app and what it started", async ({ computer }) => {
		const { end, pid } = await start("movies", computer.folder);
		stopCommand();
		expect(await end).toBe(true);
		await expect.poll(() => isRunning(pid)).toBe(false);
		expect(computer.errors).toEqual([]);
	});

	test("closes by force an app that does not answer after 5 s", async ({
		computer,
	}) => {
		const { end, pid } = await start("frozen", computer.folder);
		const { setTimeout } = globalThis;
		let endOfDelay: (() => void) | undefined;
		let closingDelay: number | undefined;
		globalThis.setTimeout = ((callback: () => void, delay: number) => {
			endOfDelay = callback;
			closingDelay = delay;
		}) as typeof setTimeout;
		stopCommand();
		globalThis.setTimeout = setTimeout;
		expect(await end).toBe(true);
		expect(isRunning(pid)).toBe(true);
		expect(closingDelay).toBe(5000);
		endOfDelay?.();
		await expect.poll(() => isRunning(pid)).toBe(false);
		expect(() => endOfDelay?.()).not.toThrow();
	});

	test("does nothing without an app", () => {
		stopCommand();
	});
});

test.describe("when the machine turns off or restarts", () => {
	test.use({
		programs: {
			systemctl: `echo "$*" >> calls\nsed -n "$(wc -l < calls)p" states`,
		},
	});

	test("YuriOS checks every second while the system stops", async ({
		computer: { folder },
	}) => {
		write(`${folder}/states`, "stopping\nrunning\n");
		const startTime = performance.now();
		await waitWhileSystemStops();
		const seconds = (performance.now() - startTime) / 1000;
		expect(Math.floor(seconds)).toBe(1);
		expect(readFileSync(`${folder}/calls`, "utf8")).toBe(
			"is-system-running\nis-system-running\n",
		);
	});

	test("YuriOS does not wait when only a service failed", async ({
		computer: { folder },
	}) => {
		write(`${folder}/states`, "degraded\n");
		await waitWhileSystemStops();
		expect(readFileSync(`${folder}/calls`, "utf8")).toBe("is-system-running\n");
	});
});
