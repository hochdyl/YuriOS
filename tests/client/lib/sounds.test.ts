import { expect } from "@playwright/test";
import { Display, test } from "@/tests/tools/browser";

declare global {
	interface Window {
		sounds: { duration: number; waves: number }[];
		speaker?: AudioContext;
	}
}

const MOVE = { duration: 110, waves: 31 };
const PRESS = { duration: 120, waves: 43 };
const OPEN = { duration: 220, waves: 68 };
const BACK = { duration: 220, waves: 55 };
const REFUSED = { duration: 240, waves: 45 };

test.use({ displayOptions: { tiles: "real" } });

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => {
		window.sounds = [];
		AudioBufferSourceNode.prototype.start = function () {
			const { buffer } = this;
			if (!buffer) throw new Error("the sound is not loaded");
			const loudSamples = buffer
				.getChannelData(0)
				.filter((sample) => Math.abs(sample) > 0.001);
			window.sounds.push({
				duration: Math.round(1000 * buffer.duration),
				waves: loudSamples.filter(
					(sample, i) => loudSamples[i - 1] < 0 && sample > 0,
				).length,
			});
		};
	});
});

async function listen(display: Display): Promise<Window["sounds"]> {
	await display.wait(1);
	return display.page.evaluate(() => window.sounds.splice(0));
}

test("YuriOS says hello when it starts, and goodbye when it turns off", async ({
	display,
}) => {
	expect(await listen(display)).toMatchObject([{ duration: 2500 }]);
	await display.press("ArrowRight", "ArrowRight", "ArrowRight", "Enter");
	const sounds = await listen(display);
	expect(sounds.slice(0, 3)).toEqual([MOVE, MOVE, MOVE]);
	expect(sounds.slice(3)).toMatchObject([{ duration: 2000 }]);
});

test("the machine waits for the end of the goodbye before it turns off", async ({
	display,
}) => {
	await listen(display);
	await display.press("ArrowRight", "ArrowRight", "ArrowRight", "Enter");
	await display.wait(1.5);
	expect(await display.commands()).toEqual([]);
	await expect.poll(() => display.commands()).toEqual(["systemctl poweroff"]);
});

test("the restart says goodbye", async ({ display }) => {
	await display.openOptions();
	await display.press("ArrowDown", "ArrowDown");
	await listen(display);
	await display.press("Enter");
	expect(await listen(display)).toMatchObject([{ duration: 2000 }]);
});

test("a move makes a sound, and none when nothing moves", async ({
	display,
}) => {
	await listen(display);
	await display.press("ArrowRight");
	expect(await listen(display)).toEqual([MOVE]);
	await display.press("ArrowUp", "Escape");
	expect(await listen(display)).toEqual([]);
});

test("a page makes a sound when it opens, and another when it closes", async ({
	display,
}) => {
	await listen(display);
	await display.openOptions();
	expect(await listen(display)).toEqual([MOVE, MOVE, OPEN]);
	await display.press("Escape");
	expect(await listen(display)).toEqual([BACK]);
});

test("a popup makes the sound of an error, then closes like a page", async ({
	display,
}) => {
	await listen(display);
	await display.updateMachine({ systemUpdate: "startFailed" });
	expect(await listen(display)).toEqual([REFUSED]);
	await display.press("Enter");
	expect(await listen(display)).toEqual([BACK]);
});

test("a popup that waits behind an app makes no sound", async ({ display }) => {
	await display.updateMachine({ commandDuration: 60_000 });
	await display.press("Enter");
	await listen(display);
	await display.updateMachine({ systemUpdate: "startFailed" });
	await expect(display.popup()).toBeAttached();
	expect(await listen(display)).toEqual([]);
});

test("a popup makes no sound while the home screen is still black", async ({
	page,
}) => {
	await page.addInitScript(() => {
		Object.assign(window, { machine: { screenFitDuration: 60_000 } });
	});
	await page.goto("/");
	const display = new Display(page);
	await expect(display.icon("YuriOS")).toBeVisible();
	await display.wait(1);
	await display.updateMachine({ systemUpdate: "startFailed" });
	await expect(display.popup()).toBeAttached();
	expect(await listen(display)).toEqual([]);
});

test("an app that cannot open makes the sound of an error", async ({
	display,
}) => {
	await listen(display);
	await display.updateMachine({ commandSucceeds: false });
	await display.press("Enter");
	await expect(display.message()).toBeVisible();
	expect(await listen(display)).toEqual([OPEN, REFUSED]);
});

test("the keys of the keyboard and the X button make a sound, but a pale key makes none", async ({
	display,
}) => {
	await display.updateMachine({ commandDuration: 60_000 });
	await display.press("ArrowRight", "Enter");
	await display.wait(1);
	await display.pressGamepad([16]);
	await listen(display);
	await display.press("Enter");
	expect(await listen(display)).toEqual([PRESS]);
	await display.pressGamepad([2]);
	expect(await listen(display)).toEqual([PRESS]);
	await display.press("ArrowDown", "ArrowDown", "ArrowDown", "ArrowLeft");
	await listen(display);
	await display.press("Enter");
	expect(await listen(display)).toEqual([]);
});

test("the home screen waits for its sounds, to appear with its hello", async ({
	page,
}) => {
	const { promise: soundsLoaded, resolve: loadSounds } =
		Promise.withResolvers<void>();
	await page.route(/\.ogg$/, async (route) => {
		await soundsLoaded;
		await route.continue();
	});
	await page.goto("/");
	const display = new Display(page);
	const logo = display.icon("YuriOS");
	await expect(logo).toBeVisible();
	await display.wait(1);
	expect(await display.opacity(logo)).toBe(0);
	loadSounds();
	await expect.poll(() => display.opacity(logo)).toBe(1);
	expect(await listen(display)).toMatchObject([{ duration: 2500 }]);
});

test("the speaker wakes up while the home screen is still black", async ({
	page,
}) => {
	await page.addInitScript(() => {
		Object.assign(window, { machine: { screenFitDuration: 60_000 } });
		window.AudioContext = class extends AudioContext {
			constructor() {
				super();
				window.speaker = this;
			}
		};
	});
	await page.goto("/");
	const display = new Display(page);
	const logo = display.icon("YuriOS");
	await expect(logo).toBeVisible();
	await display.wait(1);
	expect(await page.evaluate(() => Boolean(window.speaker))).toBe(true);
	expect(await display.opacity(logo)).toBe(0);
});

test.describe("when the sounds cannot be read", () => {
	test.beforeEach(({ page }) => page.route(/\.ogg$/, (route) => route.abort()));

	test("a tile still opens its app", async ({ display }) => {
		await display.press("Enter");
		await expect.poll(() => display.commands()).toHaveLength(1);
	});
});
