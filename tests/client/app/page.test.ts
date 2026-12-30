import { expect } from "@playwright/test";
import { type Display, test } from "@/tests/tools/browser";

const getTileIcon = (display: Display, i: number) =>
	display.tileIcon(display.tiles().nth(i));

test("no animation keeps running", async ({ display }) => {
	await display.wait(1);
	expect(await display.hasEndlessAnimation()).toBe(false);
});

test("a click changes nothing", async ({ display }) => {
	await display.press("ArrowRight");
	await display.page.mouse.click(5, 5);
	await display.press("ArrowRight");
	await expect(display.selected()).toHaveAccessibleName("Music");
});

test("a single row is centered", async ({ display }) => {
	const { x, y } = await display.place(getTileIcon(display, 1));
	expect(x).toBeCloseTo(960, 0);
	expect(y).toBeCloseTo(540, 0);
});

test.describe("many tiles", () => {
	test.use({ displayOptions: { tiles: 23 } });

	test("the selected tile is never cut", async ({ display }) => {
		await display.stopTime();
		for (const key of [
			...Array(4).fill("ArrowDown"),
			...Array(4).fill("ArrowUp"),
			...Array(5).fill("ArrowRight"),
			...Array(6).fill("ArrowLeft"),
		]) {
			await display.press(key);
			await display.wait(0.8);
			const { y, size } = await display.place(
				display.tileIcon(display.selected()),
			);
			expect(y).toBeGreaterThan(size);
			expect(y).toBeLessThan(1080 - size);
			expect(await display.opacity(display.selected())).toBe(1);
		}
	});

	test("the rows slide when the selection goes below them", async ({
		display,
	}) => {
		await display.stopTime();
		const icon = getTileIcon(display, 1);
		const before = (await display.place(icon)).y;
		await display.press("ArrowDown", "ArrowDown");
		const pictures = await display.film(0.8, () => display.place(icon));
		const places = pictures.map(({ y }) => y);
		const after = places[places.length - 1];
		expect(after).toBeLessThan(before - 200);
		expect(places.some((y) => y < before - 20 && y > after + 20)).toBe(true);
	});

	test("the screen stays in place after quick presses", async ({ display }) => {
		await display.press(...Array(4).fill("ArrowDown"));
		await display.wait(1);
		const { y } = await display.place(display.tileIcon(display.selected()));
		await display.press("ArrowUp", "ArrowDown");
		await display.wait(1);
		expect(
			(await display.place(display.tileIcon(display.selected()))).y,
		).toBeCloseTo(y, 0);
		expect((await display.place(display.words("YuriOS"))).y).toBeLessThan(200);
	});

	test("left and right loop in a row, up and down stop at the ends", async ({
		display,
	}) => {
		const pressAndGetTitle = async (...keys: string[]) => {
			await display.press(...keys);
			return display.selected().getAttribute("aria-label");
		};
		expect([
			await pressAndGetTitle("ArrowUp"),
			await pressAndGetTitle("ArrowLeft"),
			await pressAndGetTitle("ArrowDown"),
			await pressAndGetTitle(...Array(9).fill("ArrowDown")),
			await pressAndGetTitle("ArrowRight"),
		]).toEqual(["Games", "Tile 4", "Tile 9", "Tile 22", "Tile 20"]);
	});

	test("the rows are centered, and a shorter last row starts on the left", async ({
		display,
	}) => {
		const [left, right, next, last] = await Promise.all(
			[0, 4, 5, 20].map((i) => display.place(getTileIcon(display, i))),
		);
		expect((left.x + right.x) / 2).toBeCloseTo(960, 0);
		expect((left.y + next.y) / 2).toBeCloseTo(540, 0);
		expect(last.x).toBeCloseTo(left.x, 0);
	});

	test("the next row is barely visible", async ({ display }) => {
		const [first, second, third] = await Promise.all(
			[0, 5, 10].map((i) => display.opacity(display.tiles().nth(i))),
		);
		expect([first, second]).toEqual([1, 1]);
		expect(third).toBeGreaterThan(0);
		expect(third).toBeLessThan(0.5);
	});

	test("the next row hides for a message", async ({ display }) => {
		await display.updateMachine({ commandSucceeds: false });
		await display.press("Enter");
		await expect
			.poll(() =>
				Promise.all(
					[0, 10].map((i) => display.opacity(display.tiles().nth(i))),
				),
			)
			.toEqual([1, 0]);
	});
});

for (const [tiles, columns] of [
	[5, 5],
	[6, 3],
	[11, 4],
] as const)
	test.describe(`${tiles} tiles`, () => {
		test.use({ displayOptions: { tiles } });

		test(`a row has ${columns} tiles`, async ({ display }) => {
			const places = await Promise.all(
				Array.from({ length: tiles }, (_, i) =>
					display.place(getTileIcon(display, i)),
				),
			);
			const firstRow = places.filter(({ y }) => Math.abs(y - places[0].y) < 50);
			expect(firstRow).toHaveLength(columns);
		});
	});

test.describe("a tile that did not open", () => {
	test("the tile shakes", async ({ display }) => {
		await display.updateMachine({ commandSucceeds: false });
		await display.stopTime();
		await display.press("ArrowRight", "Enter");
		const pictures = await display.film(1.5, () =>
			Promise.all([0, 1, 2].map((i) => display.place(getTileIcon(display, i)))),
		);
		const moves = pictures.map((places) =>
			places.map(({ x }, i) => Math.round(x - pictures[0][i].x)),
		);
		const failed = moves.map(([, x]) => x);
		expect(await display.commands()).toEqual(["movies"]);
		expect(moves.every(([first, , last]) => first === 0 && last === 0)).toBe(
			true,
		);
		expect(Math.min(...failed)).toBeLessThan(0);
		expect(Math.max(...failed)).toBeGreaterThan(0);
		expect(failed.at(-1)).toBeCloseTo(0);
	});

	test("the message shows its icon and an alert", async ({ display }) => {
		await display.updateMachine({ commandSucceeds: false });
		await display.press("ArrowRight", "Enter");
		await expect(display.message()).toHaveText("!Movies could not open");
		await expect(display.message().locator("img")).toHaveCount(1);
		await expect(display.message().getByText("!")).toBeVisible();
	});

	test("the message fades away after a few seconds", async ({ display }) => {
		await display.updateMachine({ commandSucceeds: false });
		await display.stopTime();
		await display.press("Enter");
		await display.wait(1);
		await expect(display.message()).toBeVisible();
		await display.wait(3.5);
		await expect(display.message()).toBeVisible();
		const opacities = await display.film(0.7, () =>
			display.opacity(display.message()),
		);
		expect(opacities.some((opacity) => opacity > 0.1 && opacity < 0.9)).toBe(
			true,
		);
		await expect(display.message()).toHaveCount(0);
	});

	test("the message goes away when another tile is selected", async ({
		display,
	}) => {
		await display.updateMachine({ commandSucceeds: false });
		await display.stopTime();
		await display.press("Enter");
		await display.wait(2);
		await expect(display.message()).toBeVisible();
		await display.press("ArrowRight");
		await display.wait(1);
		await expect(display.message()).toHaveCount(0);
	});
});

test("a tile grows when it is selected", async ({ display }) => {
	await display.stopTime();
	await display.press("ArrowRight");
	const pictures = await display.film(1, async () => ({
		opacity: await display.opacity(display.words("Movies")),
		size: (await display.place(getTileIcon(display, 1))).size,
	}));
	const [before, after] = [pictures[0], pictures[pictures.length - 1]];
	expect([before.opacity, after.opacity]).toEqual([0.51, 1]);
	expect(new Set(pictures.map(({ opacity }) => opacity)).size).toBeGreaterThan(
		5,
	);
	expect(after.size).toBeCloseTo(1.16 * before.size, 0);
});

test("a tile shows its badge until it is removed", async ({ display }) => {
	const movies = display.tiles().nth(1);
	const setBadge = (title: string, value: string | null) =>
		display.page.evaluate(
			([title, value]) =>
				window.tiles.find((tile) => tile.title === title)?.setBadge(value),
			[title, value] as const,
		);
	await setBadge("Movies", "3");
	await expect(movies).toHaveText("3Movies");
	await setBadge("Music", "12");
	await expect(display.tiles()).toHaveText(["Games", "3Movies", "12Music"]);
	await setBadge("Movies", null);
	await expect(movies).toHaveText("Movies");
});

test.describe("an update that becomes ready", () => {
	test.use({ displayOptions: { tiles: "real" } });

	test("its badge is on the top right corner of its tile", async ({
		display,
	}) => {
		await display.updateMachine({ systemUpdate: "ready" });
		await display.wait(1);
		const tile = display.tiles().filter({ hasText: "!" });
		const badge = await display.place(display.badge());
		const square = await display.place(tile.locator("[class*=face]"));
		expect(badge.x).toBeGreaterThan(square.x + 0.4 * square.size);
		expect(badge.y).toBeLessThan(square.y - 0.4 * square.size);
	});

	test("its badge grows without moving", async ({ display }) => {
		await display.stopTime();
		await display.updateMachine({ systemUpdate: "ready" });
		const pictures = await display.film(0.5, () =>
			display.place(display.badge()),
		);
		const { x, y, size } = pictures[pictures.length - 1];
		expect(pictures[0].size).toBeLessThan(0.5 * size);
		for (const picture of pictures) {
			expect(picture.x).toBeCloseTo(x, 0);
			expect(picture.y).toBeCloseTo(y, 0);
		}
	});
});

test.describe("after an update that did not start", () => {
	test.use({ displayOptions: { systemUpdate: "startFailed" } });

	test("a popup stays until OK is pressed", async ({ display }) => {
		await display.wait(5);
		await expect(display.popup()).toContainText(
			"La box n'a pas pu redémarrer après la mise à jour",
		);
		await expect(display.popup()).toContainText(
			"La version précédente a été rétablie",
		);
		expect(await display.hasEndlessAnimation()).toBe(false);
		await display.press("Enter");
		await expect(display.popup()).toHaveCount(0);
	});

	test("nothing reacts behind a popup", async ({ display }) => {
		await display.press("ArrowRight", "Escape");
		await display.wait(1);
		await expect(display.popup()).toBeVisible();
		await expect(display.selected()).toHaveAccessibleName("Games");
	});

	for (const [name, press] of [
		["a keyboard", (display: Display) => display.press("Enter")],
		["a gamepad", (display: Display) => display.pressGamepad([0])],
	] as const)
		test(`OK only closes the popup, with ${name}`, async ({ display }) => {
			await press(display);
			await expect(display.popup()).toHaveCount(0);
			await expect(display.selected()).toHaveAccessibleName("Games");
			await display.press("ArrowRight", "Enter");
			await expect.poll(() => display.commands()).toEqual(["movies"]);
		});

	test("the alert of the popup is white and bold, and its button has an outline", async ({
		display,
	}) => {
		const popup = display.popup();
		const badge = popup.getByText("!");
		await expect(badge).toHaveCSS("color", "rgb(255, 255, 255)");
		await expect(badge).toHaveCSS("font-weight", "700");
		await expect(popup.locator("[class*=box]")).toHaveCSS("outline", /solid/);
	});

	test("the button of the popup is centered", async ({ display }) => {
		const popup = await display.place(display.popup());
		const button = await display.place(display.popup().getByRole("button"));
		expect(button.x).toBeCloseTo(popup.x, 0);
	});

	test("the popup shows only once", async ({ display }) => {
		await display.press("Enter");
		await expect(display.popup()).toHaveCount(0);
		await display.updateMachine({ systemUpdate: "preparing" });
		await expect(display.icon("Mise à jour en préparation")).toBeVisible();
		await display.updateMachine({ systemUpdate: "startFailed" });
		await display.wait(1);
		await expect(display.popup()).toHaveCount(0);
	});
});

test.describe("our tiles", () => {
	test.use({ displayOptions: { tiles: "real" } });

	test("the other tiles leave when a page opens, then come back", async ({
		display,
	}) => {
		const expectOpacities = () =>
			expect.poll(() =>
				Promise.all(
					[0, 1, 3].map((i) => display.opacity(getTileIcon(display, i))),
				),
			);
		await expectOpacities().toEqual([1, 1, 1]);
		await display.openOptions();
		await expectOpacities().toEqual([0, 0, 0]);
		await display.press("Escape");
		await expectOpacities().toEqual([1, 1, 1]);
	});

	test("each tile has its own message when it does not open", async ({
		display,
	}) => {
		await display.updateMachine({ commandSucceeds: false });
		await display.press("Enter");
		await expect(display.message()).toHaveText(
			"!Moonlight n'a pas pu s'ouvrir",
		);
		await expect.poll(() => display.confirmUiReadyCalls()).toBe(2);
		await display.press("ArrowLeft", "Enter");
		await expect(display.message()).toHaveText("!La box n'a pas pu s'éteindre");
	});

	test("the name of YuriOS hides while a page is open", async ({ display }) => {
		const getNameOpacity = () => display.opacity(display.words("YuriOS"));
		await display.openOptions();
		await expect.poll(getNameOpacity).toBe(0);
		await display.press("Escape");
		await expect.poll(getNameOpacity).toBe(1);
	});
});

test.describe("an update being prepared", () => {
	test.use({ displayOptions: { tiles: "real", systemUpdate: "preparing" } });

	test("a ring shows while the update is prepared, then a badge when it is ready", async ({
		display,
	}) => {
		await expect(display.icon("Mise à jour en préparation")).toBeVisible();
		expect(await display.message().count()).toBe(0);
		await expect(display.badge()).toHaveCount(0);
		await display.updateMachine({ systemUpdate: "ready" });
		await expect(display.icon("Mise à jour en préparation")).toHaveCount(0);
		const options = display.tiles().filter({ hasText: "Options" });
		await expect(options.getByText("!")).toBeVisible();
		await expect(display.badge()).toHaveCount(1);
	});

	test("the badge goes away when another update is prepared", async ({
		display,
	}) => {
		await display.updateMachine({ systemUpdate: "ready" });
		await expect(display.badge()).toHaveCount(1);
		await display.updateMachine({ systemUpdate: "preparing" });
		await expect(display.badge()).toHaveCount(0);
	});

	test("the ring goes away when the preparation fails", async ({ display }) => {
		await display.updateMachine({ systemUpdate: "preparationFailed" });
		await expect(display.icon("Mise à jour en préparation")).toHaveCount(0);
		await expect(display.badge()).toHaveCount(0);
	});
});

test.describe("an update that is ready when YuriOS starts", () => {
	test.use({ displayOptions: { tiles: "real", systemUpdate: "ready" } });

	test("the name, the badge and the ring of a tile hide while its page is open", async ({
		display,
	}) => {
		const options = display.tiles().filter({ hasText: "Options" });
		const name = options.getByText("Options");
		const badge = options.getByText("!");
		const ring = options.locator("[class*=ring]");
		const expectOpacities = () =>
			expect.poll(() =>
				Promise.all([name, badge, ring].map((part) => display.opacity(part))),
			);
		await expectOpacities().toEqual([0.51, 1, 0]);
		await display.openOptions();
		await expectOpacities().toEqual([0, 0, 0]);
		await display.press("Escape");
		await expectOpacities().toEqual([1, 1, 1]);
	});
});

test.describe("an app being installed", () => {
	const STREMIO = "com.stremio.Stremio";
	const displayOptions = {
		tiles: "real" as const,
		installProgress: { [STREMIO]: 0.4 },
	};
	test.use({ displayOptions });

	const getBar = async (display: Display) => {
		const bars = display
			.tiles()
			.nth(1)
			.locator("[class*=bar], [class*=filled]");
		const [whole, done] = await bars.evaluateAll((bars) =>
			bars.map((bar) => bar.getBoundingClientRect().width),
		);
		return {
			progress: done / whole,
			opacity: await display.opacity(bars.first()),
		};
	};
	const visibleBar = { progress: expect.closeTo(0.4), opacity: 1 };

	test("only its tile is grey, with a progress bar", async ({ display }) => {
		const faces = display.tiles().locator("[class*=face]");
		const face = faces.nth(1);
		await expect(face).toHaveCSS("filter", "grayscale(1)");
		await expect(faces.nth(0)).toHaveCSS("filter", "grayscale(0)");
		await expect.poll(() => getBar(display)).toEqual(visibleBar);
		await display.updateMachine({ installProgress: { [STREMIO]: 1 } });
		await expect(face).toHaveCSS("filter", "grayscale(0)");
		expect((await getBar(display)).opacity).toBe(0);
	});

	test("its tile turns grey softly", async ({ display }) => {
		await display.stopTime();
		await display.updateMachine({ installProgress: {} });
		await display.wait(2);
		await display.updateMachine({ installProgress: { [STREMIO]: 0.4 } });
		const pictures = await display.film(0.7, () => getBar(display));
		const opacities = pictures.map(({ opacity }) => opacity);
		expect([opacities[0], opacities.at(-1)]).toEqual([0, 1]);
		expect(new Set(opacities).size).toBeGreaterThan(10);
	});

	test("its bar moves forward at a steady pace", async ({ display }) => {
		await display.stopTime();
		await display.updateMachine({ installProgress: { [STREMIO]: 0.8 } });
		await display.wait(0.5);
		expect((await getBar(display)).progress).toBeCloseTo(0.6, 1);
		await display.wait(0.6);
		expect((await getBar(display)).progress).toBeCloseTo(0.8);
	});

	test("its bar fills up, then goes away", async ({ display }) => {
		await display.stopTime();
		expect(await getBar(display)).toEqual(visibleBar);
		await display.updateMachine({ installProgress: { [STREMIO]: 1 } });
		const pictures = await display.film(2, () => getBar(display));
		const leaving = pictures.find(({ opacity }) => opacity < 1);
		expect(leaving?.progress).toBeCloseTo(1);
		expect(pictures.at(-1)?.opacity).toBe(0);
	});

	test.describe("when flatpak is slow", () => {
		test.use({ displayOptions: { ...displayOptions, serverDelay: 3000 } });

		test("its bar never goes back", async ({ display }) => {
			expect((await getBar(display)).opacity).toBe(0);
			const progresses: number[] = [];
			await expect
				.poll(async () => {
					progresses.push((await getBar(display)).progress);
					return progresses.at(-1);
				})
				.toBeCloseTo(0.4);
			expect(progresses).toEqual(progresses.toSorted((a, b) => a - b));
		});
	});

	test("its tile shakes at each press", async ({ display }) => {
		await display.press("ArrowRight");
		await display.stopTime();
		for (const time of ["first", "second"]) {
			await display.press("Enter");
			const places = await display.film(0.6, () =>
				display.place(getTileIcon(display, 1)),
			);
			const moves = places.map(({ x }) => x - places[0].x);
			expect(Math.max(...moves), time).toBeGreaterThan(5);
			expect(moves.at(-1), time).toBeCloseTo(0, 0);
		}
	});

	test("a second press keeps the message longer", async ({ display }) => {
		await display.stopTime();
		await display.press("ArrowRight", "Enter");
		await display.wait(3);
		await display.press("Enter");
		await display.wait(3);
		await expect(display.message()).toBeVisible();
		await display.wait(2);
		await expect(display.message()).toHaveCount(0);
	});

	test("its tile shows a message, then opens the app once it is installed", async ({
		display,
	}) => {
		await display.press("ArrowRight", "Enter");
		await expect(display.message()).toHaveText(
			"Stremio est en cours d'installation",
		);
		await expect(display.message().locator("svg")).toBeVisible();
		expect(await display.message().locator("img").count()).toBe(0);
		await display.updateMachine({ installProgress: { [STREMIO]: 1 } });
		await display.press("Enter");
		await expect
			.poll(() => display.commands())
			.toEqual([`flatpak run ${STREMIO}`]);
	});
});
