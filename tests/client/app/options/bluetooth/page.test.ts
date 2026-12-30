import { expect } from "@playwright/test";
import { type Display, test } from "@/tests/tools/browser";

test.use({ displayOptions: { tiles: "real" } });

function isFading(opacities: number[]): boolean {
	const highest = Math.max(...opacities);
	return opacities.some(
		(opacity) => opacity > 0.1 * highest && opacity < 0.9 * highest,
	);
}

const DEVICES = [
	{
		address: "00:00:00:00:00:01",
		name: "Headphones",
		paired: false,
		connected: false,
	},
	{
		address: "00:00:00:00:00:02",
		name: "Gamepad",
		paired: true,
		connected: true,
	},
];

async function openBluetooth(display: Display): Promise<void> {
	await display.openOptions();
	await display.press("Enter");
}

test("Bluetooth is unavailable, then available", async ({ display }) => {
	const words = "Bluetooth indisponible";
	await openBluetooth(display);
	await expect
		.poll(() => display.opacity(display.words(words)))
		.toBeGreaterThan(0.5);
	await expect.poll(() => display.hasEndlessAnimation()).toBe(false);
	await display.stopTime();
	await display.updateMachine({ bluetoothDevices: [] });
	const leaving = await display.film(1.6, () =>
		display.opacity(display.words(words)),
	);
	expect(leaving.at(-1)).toBe(0);
	expect(isFading(leaving)).toBe(true);
	expect(await display.hasEndlessAnimation()).toBe(true);
	await expect(display.words("Aucun appareil trouvé")).toBeVisible();
});

test("nothing is unavailable before the first answer", async ({ display }) => {
	await display.updateMachine({ bluetoothDevices: [], serverDelay: 1500 });
	await display.openOptions();
	await display.stopTime();
	await display.press("Enter");
	const unavailable = await display.film(2, () =>
		display.opacity(display.words("Bluetooth indisponible")),
	);
	expect(new Set(unavailable)).toEqual(new Set([0]));
	expect(await display.hasEndlessAnimation()).toBe(true);
});

test("the page scans only while it is open", async ({ display }) => {
	await display.updateMachine({ bluetoothDevices: [] });
	await openBluetooth(display);
	await expect
		.poll(async () => (await display.getMachine()).scanningBluetooth)
		.toBe(true);
	await expect.poll(() => display.hasEndlessAnimation()).toBe(true);
	await display.press("Escape");
	await expect
		.poll(async () => (await display.getMachine()).scanningBluetooth)
		.toBe(false);
	await expect.poll(() => display.hasEndlessAnimation()).toBe(false);
});

test("the last devices show when the page opens again", async ({ display }) => {
	await display.updateMachine({ bluetoothDevices: DEVICES });
	await openBluetooth(display);
	await expect(display.words("Headphones")).toBeVisible();
	await display.press("Escape");
	await expect(display.words("Headphones")).toHaveCount(0);
	await display.updateMachine({
		bluetoothDevices: [DEVICES[1]],
		serverDelay: 2000,
	});
	await display.press("Enter");
	await display.wait(1);
	await expect(display.words("Headphones")).toBeVisible();
	await expect(display.words("Headphones")).toHaveCount(0);
	await expect(display.words("Gamepad")).toBeVisible();
});

test("the connected devices come first, then the paired ones, and a press connects the others", async ({
	display,
}) => {
	const speaker = {
		...DEVICES[0],
		address: "00:00:00:00:00:03",
		name: "Speaker",
		paired: true,
	};
	await display.updateMachine({ bluetoothDevices: [...DEVICES, speaker] });
	await openBluetooth(display);
	await expect(
		display.page.getByText(/^(Gamepad|Speaker|Headphones)$/),
	).toHaveText(["Gamepad", "Speaker", "Headphones"]);
	await expect(display.words("Nouveau")).toBeVisible();
	await display.press("ArrowDown", "ArrowDown", "Enter");
	await expect(display.words("Connecté")).toHaveCount(2);
});

test("a popup says that a device did not connect", async ({ display }) => {
	await display.updateMachine({
		bluetoothDevices: DEVICES,
		bluetoothConnectionSucceeds: false,
	});
	await openBluetooth(display);
	await expect(display.words("Headphones")).toBeVisible();
	await display.press("ArrowDown", "Enter");
	await expect(display.popup()).toContainText(
		"Headphones n'a pas pu se connecter",
	);
	await expect(display.popup().locator("[class*=box]")).toHaveCSS(
		"background-color",
		"color(srgb 0.0588235 0.541176 0.541176 / 0.88)",
	);
	await display.press("Escape", "ArrowUp", "Enter");
	await expect(display.popup()).toHaveCount(0);
	await display.updateMachine({ bluetoothConnectionSucceeds: true });
	await display.press("Enter");
	await expect(display.words("Connecté")).toHaveCount(2);
});

test("two failures show only one popup", async ({ display }) => {
	await display.updateMachine({
		bluetoothDevices: [DEVICES[0]],
		bluetoothConnectionSucceeds: false,
	});
	await openBluetooth(display);
	await expect(display.words("Headphones")).toBeVisible();
	await display.press("Enter");
	await expect(display.popup()).toBeVisible();
	await display.press("Enter", "Enter");
	await display.wait(0.5);
	await expect(display.popup()).toHaveCount(1);
	await display.press("Enter");
	await expect(display.popup()).toHaveCount(0);
});

test("the selection stays on its device when the list changes", async ({
	display,
}) => {
	const gamepad = { ...DEVICES[1], name: "Xbox Controller" };
	const headphones = { ...DEVICES[0], paired: true };
	await display.updateMachine({ bluetoothDevices: [gamepad, headphones] });
	await openBluetooth(display);
	const names = display.page.getByText(/^(Xbox Controller|Headphones)$/);
	await expect(names).toHaveText(["Xbox Controller", "Headphones"]);
	await display.press("ArrowDown", "Enter");
	await expect(names).toHaveText(["Headphones", "Xbox Controller"]);
	await display.updateMachine({ bluetoothDevices: [gamepad, headphones] });
	await expect(names).toHaveText(["Xbox Controller", "Headphones"]);
	await display.press("Enter");
	await expect
		.poll(
			async () => (await display.getMachine()).bluetoothDevices?.[1]?.connected,
		)
		.toBe(true);
});

test("a device fades in when it is found, and out when it is gone", async ({
	display,
}) => {
	await display.updateMachine({ bluetoothDevices: [] });
	await openBluetooth(display);
	await expect(display.words("Aucun appareil trouvé")).toBeVisible();
	await display.stopTime();
	const getOpacity = () => display.opacity(display.words("Headphones"));
	await display.updateMachine({ bluetoothDevices: [DEVICES[0]] });
	const coming = await display.film(1.6, getOpacity);
	expect(coming[0]).toBeLessThan(0.1);
	expect(coming.at(-1)).toBe(1);
	expect(isFading(coming)).toBe(true);
	await expect(display.words("Aucun appareil trouvé")).toHaveCount(0);
	await display.updateMachine({ bluetoothDevices: [] });
	const going = await display.film(1.6, getOpacity);
	expect(going[0]).toBeGreaterThan(0.9);
	expect(going.at(-1)).toBe(0);
	expect(isFading(going)).toBe(true);
});

test("a device slides to its new place", async ({ display }) => {
	const gamepad = { ...DEVICES[1], name: "Xbox Controller" };
	const headphones = { ...DEVICES[0], paired: true };
	await display.updateMachine({ bluetoothDevices: [gamepad, headphones] });
	await openBluetooth(display);
	await expect(display.words("Headphones")).toBeVisible();
	await display.stopTime();
	await display.updateMachine({
		bluetoothDevices: [gamepad, { ...headphones, connected: true }],
	});
	const pictures = await display.film(1.6, () =>
		display.place(display.words("Headphones")),
	);
	const places = pictures.map(({ y }) => y);
	const [before, after] = [places[0], places[places.length - 1]];
	expect(after).toBeLessThan(before - 100);
	expect(places.some((y) => y < before - 20 && y > after + 20)).toBe(true);
});

test("a press on a connected device does nothing", async ({ display }) => {
	await display.updateMachine({
		bluetoothDevices: DEVICES,
		bluetoothConnectionDuration: 2000,
	});
	await openBluetooth(display);
	await expect(display.words("Gamepad")).toBeVisible();
	await display.press("Enter");
	await display.wait(1);
	expect(await display.words("Connecté").count()).toBe(1);
	await display.press("ArrowDown", "Enter");
	await expect(display.words("Connecté")).toHaveCount(2);
});

test("a device shows that it is connecting", async ({ display }) => {
	const headphones = { ...DEVICES[0], paired: true };
	await display.updateMachine({
		bluetoothDevices: [headphones],
		bluetoothConnectionDuration: 3000,
	});
	await openBluetooth(display);
	await expect(display.words("Associé")).toBeVisible();
	await display.press("Enter");
	await display.updateMachine({
		bluetoothDevices: [{ ...headphones, connected: true }],
	});
	await display.wait(0.5);
	await expect(display.words("Connexion…")).toBeVisible();
	await expect(display.words("Connecté")).toBeVisible();
	await expect(display.words("Connexion…")).toHaveCount(0);
});

test("a connection continues after the page closes, one at a time", async ({
	display,
}) => {
	await display.updateMachine({
		bluetoothDevices: [DEVICES[0], { ...DEVICES[1], connected: false }],
		bluetoothConnectionDuration: 4000,
	});
	await openBluetooth(display);
	await expect(display.words("Headphones")).toBeVisible();
	await display.press("Enter");
	await expect(display.words("Connexion…")).toBeVisible();
	await display.press("Escape");
	await expect(display.words("Headphones")).toHaveCount(0);
	await display.press("Enter");
	await expect(display.words("Connexion…")).toBeVisible();
	await display.press("ArrowDown", "Enter");
	await expect(display.words("Connecté")).toBeVisible();
	await expect(display.words("Connexion…")).toHaveCount(0);
	await display.wait(1.5);
	expect(await display.words("Connecté").count()).toBe(1);
});

test("on a 4K screen, a device slides from its own place", async ({
	display,
}) => {
	await display.page.setViewportSize({ width: 3840, height: 2160 });
	const headphones = { ...DEVICES[0], paired: true };
	await display.updateMachine({ bluetoothDevices: [DEVICES[1], headphones] });
	await openBluetooth(display);
	await display.wait(1);
	await display.stopTime();
	const getPlace = () => display.place(display.words("Headphones"));
	const before = await getPlace();
	await display.updateMachine({ bluetoothDevices: [headphones] });
	const pictures = await display.film(0.8, getPlace);
	expect(Math.max(...pictures.map(({ y }) => y))).toBeCloseTo(before.y, 0);
	expect(pictures.at(-1)?.y).toBeLessThan(before.y - 100);
});

test("an arrow shows that there are more devices", async ({ display }) => {
	await display.updateMachine({
		bluetoothDevices: Array.from({ length: 7 }, (_, i) => ({
			...DEVICES[0],
			address: `${i}`,
			name: `Device ${i}`,
		})),
	});
	await openBluetooth(display);
	const getArrow = (rotation: number) =>
		display.page.locator(`img[style*="rotate(${rotation}deg)"]`).last();
	const [up, down] = [getArrow(90), getArrow(-90)];
	await expect.poll(() => display.opacity(down)).toBe(0.5);
	expect(await display.opacity(up)).toBe(0);
	await display.press("ArrowDown", "ArrowDown", "ArrowDown");
	await expect.poll(() => display.opacity(up)).toBe(0.5);
	expect(await display.opacity(down)).toBe(0.5);
	await display.press("ArrowDown", "ArrowDown", "ArrowDown");
	await expect.poll(() => display.opacity(down)).toBe(0);
	expect(await display.opacity(up)).toBe(0.5);
});

test("five devices show at a time, down to the last one", async ({
	display,
}) => {
	const names = Array.from({ length: 7 }, (_, i) => `Device ${i}`);
	await display.updateMachine({
		bluetoothDevices: names.map((name) => ({
			...DEVICES[0],
			address: name,
			name,
		})),
	});
	await openBluetooth(display);
	const getVisibleNames = async () => {
		await display.wait(1);
		const opacities = await Promise.all(
			names.map((name) => display.opacity(display.words(name))),
		);
		return names.filter((_, i) => opacities[i]);
	};
	expect(await getVisibleNames()).toEqual(names.slice(0, 5));
	const { y } = await display.place(display.words("Device 0"));
	await display.press(...names.map(() => "ArrowDown"));
	expect(await getVisibleNames()).toEqual(names.slice(2));
	expect((await display.place(display.words("Device 2"))).y).toBeCloseTo(y, 0);
});

test("a long name is cut before the check", async ({ display }) => {
	const name = "Soundcore Liberty 4 NC Wireless Noise Cancelling Earbuds";
	await display.updateMachine({ bluetoothDevices: [{ ...DEVICES[1], name }] });
	await openBluetooth(display);
	const text = display.words(name);
	await expect.poll(() => display.opacity(text)).toBe(1);
	const [line, check] = await text.evaluate((text) =>
		[text, text.parentElement?.querySelector("img")].map((element) =>
			element?.getBoundingClientRect().toJSON(),
		),
	);
	expect(line.right).toBeLessThan(check.left);
	const between = {
		x: Math.round(line.right) + 2,
		y: Math.round(line.top),
		width: Math.round(check.left - line.right) - 4,
		height: Math.round(line.height),
	};
	expect(await display.brightest(between)).toBeLessThan(200);
});
