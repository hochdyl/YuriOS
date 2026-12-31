import {
	test as base,
	expect,
	type Locator,
	type Page,
} from "@playwright/test";
import type { Machine } from "@/client/lib/api/mock";
import { createGamepad } from "@/tests/tools/gamepad";

const ZOOM = 1280 / 1920;

const MACHINE: Partial<Machine> = {
	commandDuration: 0,
	bluetoothDevices: null,
	bluetoothConnectionDuration: 0,
	wifiNetworks: null,
	wifiConnectionDuration: 0,
};

type DisplayOptions = { tiles?: number | "real" } & Partial<Machine>;

export class Display {
	readonly page: Page;
	private timeStopped = false;

	constructor(page: Page) {
		this.page = page;
	}

	async press(...keys: string[]): Promise<void> {
		for (const key of keys) await this.page.keyboard.press(key);
	}

	wait(seconds: number): Promise<void> {
		if (this.timeStopped) return this.page.clock.runFor(1000 * seconds);
		return this.page.waitForTimeout(1000 * seconds);
	}

	async stopTime(): Promise<void> {
		const now = await this.page.evaluate(() => {
			delete (Element.prototype as Partial<Element>).animate;
			return Date.now();
		});
		await this.page.clock.pauseAt(now + 5000);
		this.timeStopped = true;
		await this.wait(1);
	}

	async film<Picture>(
		seconds: number,
		takePicture: () => Promise<Picture>,
	): Promise<Picture[]> {
		const pictures = [await takePicture()];
		for (let i = 0; i < 20 * seconds; i++) {
			await this.wait(1 / 20);
			pictures.push(await takePicture());
		}
		return pictures;
	}

	async commands(): Promise<string[]> {
		return (await this.getMachine()).commands;
	}

	async confirmUiReadyCalls(): Promise<number> {
		return (await this.getMachine()).confirmUiReadyCalls;
	}

	async updateMachine(change: Partial<Machine>): Promise<void> {
		await this.page.evaluate((change) => window.updateMachine(change), change);
	}

	getMachine(): Promise<Machine> {
		return this.page.evaluate(() => window.machine);
	}

	words(words: string): Locator {
		return this.page.getByText(words, { exact: true });
	}

	opacity(locator: Locator): Promise<number> {
		return locator.evaluateAll(([element]) => {
			const getOpacity = (element: Element | null): number =>
				element
					? Number(getComputedStyle(element).opacity) *
						getOpacity(element.parentElement)
					: 1;
			return element ? getOpacity(element) : 0;
		});
	}

	tiles(): Locator {
		return this.page.getByRole("option");
	}

	selected(): Locator {
		return this.page.getByRole("option", { selected: true });
	}

	tileIcon(tile: Locator): Locator {
		return tile.locator("img");
	}

	message(): Locator {
		return this.page.getByRole("alert");
	}

	async openOptions(): Promise<void> {
		await this.press("ArrowRight", "ArrowRight", "Enter");
		await expect(this.words("Noyau Linux")).toBeVisible();
	}

	popup(): Locator {
		return this.page.getByRole("alertdialog");
	}

	badge(): Locator {
		return this.words("!");
	}

	icon(name: "Hors ligne" | "Mise à jour en préparation" | "YuriOS"): Locator {
		return this.page.getByRole("img", { name });
	}

	async place(
		locator: Locator,
	): Promise<{ x: number; y: number; size: number }> {
		const box = await locator.boundingBox();
		if (!box) throw new Error("it is not on the screen");
		return {
			x: (box.x + box.width / 2) / ZOOM,
			y: (box.y + box.height / 2) / ZOOM,
			size: box.height / ZOOM,
		};
	}

	async brightest(area?: {
		x: number;
		y: number;
		width: number;
		height: number;
	}): Promise<number> {
		const picture = await this.page.screenshot({ clip: area });
		return this.page.evaluate(async (png) => {
			const image = new Image();
			image.src = `data:image/png;base64,${png}`;
			await image.decode();
			const canvas = new OffscreenCanvas(image.width, image.height);
			const context = canvas.getContext("2d");
			if (!context) return 0;
			context.drawImage(image, 0, 0);
			const pixels = context.getImageData(0, 0, image.width, image.height).data;
			return pixels.reduce(
				(brightest, value, i) =>
					i % 4 === 3 ? brightest : Math.max(brightest, value),
				0,
			);
		}, picture.toString("base64"));
	}

	async pressGamepad(down: number[], other?: Partial<Gamepad>): Promise<void> {
		await this.page.evaluate(
			(gamepad) => {
				navigator.getGamepads = () => [gamepad as Gamepad];
			},
			createGamepad(down, other),
		);
	}

	hasEndlessAnimation(): Promise<boolean> {
		return this.page.evaluate(() =>
			document
				.getAnimations()
				.some(
					(animation) =>
						animation.effect?.getComputedTiming().iterations === Infinity,
				),
		);
	}
}

export const test = base.extend<{
	displayOptions: DisplayOptions;
	display: Display;
}>({
	displayOptions: [{}, { option: true }],
	display: async ({ page, displayOptions }, use) => {
		const { tiles = 3, ...machine } = displayOptions;
		await page.addInitScript((machine) => Object.assign(window, { machine }), {
			...MACHINE,
			...machine,
		});
		await page.clock.install();
		const display = new Display(page);
		await page.goto(
			tiles === "real" ? "/" : `/tests/tools/display/index.html?tiles=${tiles}`,
		);
		await expect.poll(() => display.confirmUiReadyCalls()).toBe(1);
		await use(display);
	},
});
