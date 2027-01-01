import { expect } from "@playwright/test";
import { Display, test } from "@/tests/tools/browser";

test("YuriOS fades in from black when it starts", async ({ display }) => {
	await display.stopTime();
	await display.page.reload();
	await expect(display.tiles()).toHaveCount(3);
	const tile = display.tiles().first();
	expect(await display.opacity(tile)).toBe(0);
	const waitForNextPicture = async () => {
		await display.wait(0.05);
		return display.opacity(tile);
	};
	await expect.poll(waitForNextPicture).toBeGreaterThan(0);
	expect(await display.opacity(tile)).toBeLessThan(1);
});

test("a tile opens its app, then YuriOS comes back", async ({ display }) => {
	await display.press("ArrowRight", "Enter");
	await expect.poll(() => display.commands()).toEqual(["movies"]);
	await expect.poll(() => display.confirmUiReadyCalls()).toBe(2);
	expect(await display.message().count()).toBe(0);
});

test("a key held down counts once", async ({ display }) => {
	await display.page.keyboard.down("ArrowRight");
	await display.page.keyboard.down("ArrowRight");
	await expect(display.selected()).toHaveAccessibleName("Movies");
});

test("no press is lost when the gamepad is pressed very fast", async ({
	display,
}) => {
	await display.stopTime();
	for (const title of ["Movies", "Music", "Games", "Movies"]) {
		await display.pressGamepad([15]);
		await display.wait(0.005);
		await display.pressGamepad([]);
		await display.wait(0.005);
		await expect(display.selected()).toHaveAccessibleName(title);
	}
});

test("the buttons do nothing while an app is open", async ({ display }) => {
	await display.updateMachine({ commandDuration: 1500 });
	await display.press("Enter", "ArrowRight", "Enter");
	await expect.poll(() => display.commands()).toEqual(["games"]);
	await display.press(" ");
	await expect.poll(() => display.confirmUiReadyCalls()).toBe(2);
	expect(await display.commands()).toEqual(["games"]);
	await expect(display.selected()).toHaveAccessibleName("Games");
});

for (const [name, mapping, buttons] of [
	["a known", "standard", [4, 5, 8, 9]],
	["an unknown", "", [6, 7, 10, 11]],
] as const)
	test(`four buttons of ${name} gamepad close the app`, async ({ display }) => {
		await display.updateMachine({ commandDuration: 60_000 });
		await display.press("Enter");
		await expect.poll(() => display.commands()).toEqual(["games"]);
		for (const missing of buttons) {
			const three = buttons.filter((button) => button !== missing);
			await display.pressGamepad(three, { mapping });
			await display.wait(0.1);
		}
		await display.wait(1);
		expect(await display.confirmUiReadyCalls()).toBe(1);
		await display.pressGamepad([...buttons], { mapping });
		await expect.poll(() => display.confirmUiReadyCalls()).toBe(2);
		await display.wait(1);
		expect(await display.commands()).toEqual(["games"]);
	});

test("a popup waits until the app closes", async ({ display }) => {
	await display.updateMachine({ commandDuration: 1500 });
	await display.press("Enter");
	await expect.poll(() => display.commands()).toEqual(["games"]);
	await display.updateMachine({ systemUpdate: "startFailed" });
	await display.press("Enter");
	await expect.poll(() => display.confirmUiReadyCalls()).toBe(2);
	await expect(display.popup()).toBeVisible();
});

test.describe("when YuriOS starts without a network", () => {
	test.use({ displayOptions: { ipAddress: null } });

	test("an icon shows", async ({ display }) => {
		await expect(display.icon("Hors ligne")).toBeVisible();
		const around = { x: 1180, y: 44, width: 43, height: 43 };
		await expect.poll(() => display.brightest(around)).toBeGreaterThan(200);
	});
});

test.describe("without a network", () => {
	test.use({ displayOptions: { tiles: "real" } });

	test("an icon blinks on every page", async ({ display }) => {
		const icon = display.icon("Hors ligne");
		const expectOpacity = () =>
			expect.poll(() => display.opacity(icon), { intervals: [100] });
		await display.updateMachine({ ipAddress: null });
		await display.openOptions();
		await expectOpacity().toBeGreaterThan(0.8);
		await display.press("Enter");
		await expect(display.words("Bluetooth indisponible")).toBeVisible();
		await expectOpacity().toBeGreaterThan(0.8);
		await expectOpacity().toBeLessThan(0.4);
		await display.updateMachine({ ipAddress: "192.168.1.20" });
		await expect(icon).toHaveCount(0);
	});

	test("nothing shows when the network comes back quickly", async ({
		display,
	}) => {
		await display.stopTime();
		await display.updateMachine({ ipAddress: null });
		await display.wait(2.9);
		await expect(display.icon("Hors ligne")).toHaveCount(0);
		await display.updateMachine({ ipAddress: "192.168.1.20" });
		await display.wait(1);
		await expect(display.icon("Hors ligne")).toHaveCount(0);
	});

	test("the screen is black while an app is open, even without a network", async ({
		display,
	}) => {
		await display.updateMachine({ ipAddress: null });
		await expect(display.icon("Hors ligne")).toBeVisible();
		await display.updateMachine({ commandDuration: 60_000 });
		await display.press("Enter");
		await expect.poll(() => display.brightest()).toBe(0);
	});

	test("the preparation of an update is hidden", async ({ display }) => {
		await display.updateMachine({ systemUpdate: "preparing" });
		await display.openOptions();
		await expect(
			display.words("Nouvelle version en préparation"),
		).toBeVisible();
		await expect(display.icon("Mise à jour en préparation")).toBeVisible();
		await display.updateMachine({ ipAddress: null });
		await expect(display.icon("Hors ligne")).toBeVisible();
		await expect(display.icon("Mise à jour en préparation")).toHaveCount(0);
		await expect(display.words("Redémarrer la box")).toBeVisible();
		await display.updateMachine({ ipAddress: "192.168.1.20" });
		await expect(display.icon("Mise à jour en préparation")).toBeVisible();
		await expect(
			display.words("Nouvelle version en préparation"),
		).toBeVisible();
		await display.updateMachine({ systemUpdate: "preparationFailed" });
		const failed = display.words(
			"La mise à jour a échoué, redémarrer pour réessayer",
		);
		await expect(failed).toBeVisible();
		await display.updateMachine({ ipAddress: null });
		await expect(failed).toHaveCount(0);
		await display.updateMachine({ systemUpdate: "ready" });
		await expect(display.words("Une nouvelle version est prête")).toBeVisible();
	});
});

test("YuriOS fills the screen, whatever its size", async ({ display }) => {
	const tile = display.tileIcon(display.tiles().last());
	const { x, size } = await display.place(tile);
	await display.page.setViewportSize({ width: 3840, height: 2160 });
	await expect
		.poll(async () => (await display.place(tile)).size)
		.toBeCloseTo(3 * size, 0);
	expect((await display.place(tile)).x).toBeCloseTo(3 * x, 0);
});

test("YuriOS stays between two black bands on a screen that is not 16:9", async ({
	display,
}) => {
	await display.page.setViewportSize({ width: 1600, height: 720 });
	const left = { x: 0, y: 0, width: 150, height: 720 };
	await expect.poll(() => display.brightest(left)).toBe(0);
	await display.page.setViewportSize({ width: 1280, height: 960 });
	const top = { x: 0, y: 0, width: 1280, height: 110 };
	await expect.poll(() => display.brightest(top)).toBe(0);
});

test("the mouse is hidden", async ({ display }) => {
	expect(
		await display.page.evaluate(() => getComputedStyle(document.body).cursor),
	).toBe("none");
});

test("the gamepad selects a tile and opens it", async ({ display }) => {
	await display.pressGamepad([15]);
	await expect(display.selected()).toHaveAccessibleName("Movies");
	await display.pressGamepad([0]);
	await expect.poll(() => display.commands()).toEqual(["movies"]);
});

test.describe("our tiles", () => {
	test.use({ displayOptions: { tiles: "real" } });

	test("every tile has a title and an icon", async ({ display }) => {
		await expect(display.tiles()).toHaveText([
			"Moonlight",
			"Stremio",
			"Options",
			"Éteindre",
		]);
		const icons = await display
			.tileIcon(display.tiles())
			.evaluateAll((icons) =>
				icons.map(
					(icon) => icon instanceof HTMLImageElement && icon.naturalWidth,
				),
			);
		expect(icons.every((width) => width)).toBe(true);
	});

	test("the tile of a page is in line with its title, on a screen of any shape", async ({
		display,
	}) => {
		await display.page.setViewportSize({ width: 1280, height: 960 });
		await display.openOptions();
		await display.wait(1);
		const tile = await display.place(display.tileIcon(display.tiles().nth(2)));
		const title = await display.place(display.words("Options").last());
		expect(Math.abs(tile.y - title.y)).toBeLessThan(2);
	});

	test("Space opens a tile, and Backspace goes back", async ({ display }) => {
		await display.press("ArrowRight", "ArrowRight", " ");
		await expect(display.words("Noyau Linux")).toBeVisible();
		await display.press("Backspace");
		await expect(display.words("Noyau Linux")).toHaveCount(0);
	});

	test("every tile opens something", async ({ display }) => {
		for (const [i, command] of [
			"flatpak run com.moonlight_stream.Moonlight",
			"flatpak run com.stremio.Stremio --no-window-decorations",
		].entries()) {
			await display.press("Enter");
			await expect.poll(() => display.commands()).toHaveLength(i + 1);
			expect((await display.commands())[i]).toBe(command);
			await expect.poll(() => display.confirmUiReadyCalls()).toBe(i + 2);
			await display.press("ArrowRight");
		}
		await display.press("Enter");
		await expect(display.words("Noyau Linux")).toBeVisible();
		await display.press("Escape");
		await expect(display.words("Noyau Linux")).toHaveCount(0);
		await display.press("ArrowRight", "Enter");
		await expect.poll(() => display.commands()).toHaveLength(3);
		expect((await display.commands())[2]).toBe("systemctl poweroff");
	});
});

test.describe("while Options closes", () => {
	test.use({ displayOptions: { tiles: "real" } });

	test("another tile opens from its own place", async ({ display }) => {
		await display.openOptions();
		await display.stopTime();
		await display.press("Escape");
		await display.wait(0.1);
		await display.press("ArrowLeft", "Enter");
		const stremio = display.tileIcon(display.tiles().nth(1));
		const places = await display.film(0.6, () => display.place(stremio));
		const far = places.map(({ x }) => Math.abs(x - (places.at(-1)?.x ?? 0)));
		expect(Math.max(...far)).toBeLessThan(50);
	});

	test("Options opens again on its first button", async ({ display }) => {
		await display.openOptions();
		await display.stopTime();
		await display.press("ArrowDown", "Escape");
		await display.wait(0.1);
		await display.press("Enter", "Enter");
		await display.wait(1);
		await expect(display.words("Bluetooth indisponible")).toBeVisible();
	});
});

test.describe("the light of the background", () => {
	test.use({ displayOptions: { tiles: "real" } });

	const getLight = (display: Display) => display.page.locator("[class*=light]");

	test("the light has the color of the selected tile", async ({ display }) => {
		for (const name of ["Moonlight", "Stremio", "Options"]) {
			await expect(display.selected()).toHaveAccessibleName(name);
			const color = await display
				.tileIcon(display.selected())
				.evaluate((icon) => getComputedStyle(icon).color);
			await expect(getLight(display)).toHaveCSS("color", color);
			await display.press("ArrowRight");
		}
	});

	test("the light fades away from the selected tile", async ({ display }) => {
		const size = { width: 20, height: 20 };
		const near = await display.brightest({ x: 380, y: 520, ...size });
		const further = await display.brightest({ x: 740, y: 520, ...size });
		const away = await display.brightest({ x: 1250, y: 690, ...size });
		expect(near).toBeGreaterThan(further + 5);
		expect(further).toBeGreaterThan(away + 5);
	});

	test("the light slides to the next tile", async ({ display }) => {
		await display.stopTime();
		const light = getLight(display);
		const from = (await display.place(light)).x;
		await display.press("ArrowRight");
		await display.wait(0.1);
		const between = (await display.place(light)).x;
		await display.wait(1.2);
		const to = (await display.place(light)).x;
		expect(between).toBeGreaterThan(from + 5);
		expect(between).toBeLessThan(to - 5);
	});

	test("the light changes color while it slides", async ({ display }) => {
		await display.stopTime();
		await display.press("ArrowRight");
		await display.wait(0.35);
		const getColor = () =>
			getLight(display).evaluate((light) => getComputedStyle(light).color);
		const between = await getColor();
		await display.wait(1);
		expect(between).not.toBe(await getColor());
	});

	const expectLightBehind = async (display: Display, words: string) => {
		const lit = display.page.locator("[class*=box], [class*=empty]", {
			has: display.words(words),
		});
		await display.wait(1);
		const light = await display.place(getLight(display));
		const { x, y } = await display.place(lit);
		expect(Math.abs(light.x - x)).toBeLessThan(2);
		expect(Math.abs(light.y - y)).toBeLessThan(2);
	};

	test("the light goes to the selected button, even in a long list", async ({
		display,
	}) => {
		await display.updateMachine({
			bluetoothDevices: Array.from({ length: 8 }, (_, i) => ({
				address: `${i}`,
				name: `Device ${i}`,
				paired: true,
				connected: false,
			})),
		});
		await display.openOptions();
		await display.press("Enter");
		await expectLightBehind(display, "Device 0");
		await display.press(...Array(4).fill("ArrowDown"));
		await expectLightBehind(display, "Device 4");
		await display.press(...Array(3).fill("ArrowDown"));
		await expectLightBehind(display, "Device 7");
	});

	test("the light goes to the next button when the selected button goes away", async ({
		display,
	}) => {
		const devices = ["Headphones", "Speaker"].map((name) => ({
			address: name,
			name,
			paired: true,
			connected: false,
		}));
		await display.updateMachine({ bluetoothDevices: devices });
		await display.openOptions();
		await display.press("Enter");
		await expectLightBehind(display, "Headphones");
		await display.updateMachine({ bluetoothDevices: [devices[1]] });
		await expectLightBehind(display, "Speaker");
	});

	test("the light goes behind the text of an empty list", async ({
		display,
	}) => {
		await display.openOptions();
		await display.press("Enter");
		await expectLightBehind(display, "Bluetooth indisponible");
	});

	test("the light goes to the selected key", async ({ display }) => {
		await display.updateMachine({
			wifiNetworks: [
				{ name: "Home", secured: true, saved: false, connected: false },
			],
		});
		await display.openOptions();
		await display.press("ArrowDown", "Enter");
		await expect(display.words("Home")).toBeVisible();
		await display.press("Enter");
		await expectLightBehind(display, "a");
		await display.press("ArrowRight", "ArrowDown");
		await expectLightBehind(display, "s");
	});

	test("the light follows a tile to its page and back", async ({ display }) => {
		await display.press("ArrowRight", "ArrowRight");
		await display.stopTime();
		const both = [getLight(display), display.tileIcon(display.tiles().nth(2))];
		for (const button of ["Enter", "Escape"]) {
			await display.press(button);
			const pictures = await display.film(0.7, () =>
				Promise.all(both.map((each) => display.place(each))),
			);
			for (const axis of ["x", "y"] as const) {
				const [light, tile] = [0, 1].map((i) => {
					const places = pictures.map((picture) => picture[i][axis]);
					const [from, to] = [places[0], places[places.length - 1]];
					return places.map((place) => (place - from) / (to - from));
				});
				for (const [i, progress] of light.entries())
					expect(
						Math.abs(progress - tile[i]),
						`${button} ${axis}`,
					).toBeLessThan(0.05);
			}
		}
	});
});

test("YuriOS fits a screen that changes size while it starts", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const { innerWidth, innerHeight } = window;
		Object.assign(window, {
			innerWidth: 2 * innerWidth,
			innerHeight: 2 * innerHeight,
		});
		window.addEventListener = new Proxy(window.addEventListener, {
			apply(listen, target, params) {
				if (params[0] === "resize")
					Object.assign(window, { innerWidth, innerHeight });
				Reflect.apply(listen, target, params);
			},
		});
	});
	await page.goto("/");
	const logo = new Display(page).icon("YuriOS");
	await expect(logo).toBeInViewport({ ratio: 1 });
});
