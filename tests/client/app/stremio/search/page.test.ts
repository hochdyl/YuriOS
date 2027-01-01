import { expect } from "@playwright/test";
import { type Display, test } from "@/tests/tools/browser";

test.use({ displayOptions: { tiles: "real", commandDuration: 60_000 } });

const getField = (display: Display) =>
	display.page.getByPlaceholder("Recherche");

async function openStremio(display: Display): Promise<void> {
	await display.press("ArrowRight", "Enter");
	await expect.poll(() => isYuriosVisible(display)).toBe(false);
}

async function isYuriosVisible(display: Display): Promise<boolean> {
	return (await display.getMachine()).windowVisible;
}

test("the Home button searches in Stremio", async ({ display }) => {
	await openStremio(display);
	await display.pressGamepad([16]);
	await expect(getField(display)).toBeVisible();
	expect(await isYuriosVisible(display)).toBe(true);
	await display.wait(1);
	await display.page.keyboard.type("thé & café");
	await display.press("Enter");
	await expect.poll(() => isYuriosVisible(display)).toBe(false);
	const { links } = await display.getMachine();
	expect(links).toEqual([
		{
			appId: "com.stremio.Stremio",
			link: "stremio:///search?search=th%C3%A9%20%26%20caf%C3%A9",
		},
	]);
});

test("the keyboard rises over Stremio, then goes down, without the home screen", async ({
	display,
}) => {
	await openStremio(display);
	await display.stopTime();
	const film = () =>
		display.film(0.7, async () => ({
			y: await display.page.evaluate(
				() => document.querySelector("input")?.getBoundingClientRect().y ?? 0,
			),
			keyboard: await display.opacity(getField(display)),
			logo: await display.opacity(display.icon("YuriOS")),
			tile: await display.opacity(display.words("Moonlight")),
		}));
	await display.pressGamepad([16]);
	const opening = await film();
	await display.pressGamepad([1]);
	const closing = await film();
	expect(opening.at(-1)?.keyboard).toBe(1);
	expect(await isYuriosVisible(display)).toBe(false);
	for (const { logo, tile } of [...opening, ...closing])
		expect([logo, tile]).toEqual([0, 0]);
	for (const pictures of [opening, closing])
		expect(Math.max(...pictures.map(({ y }) => y))).toBeGreaterThan(
			closing[0].y + 10,
		);
});

test("Stremio is only seen through the keyboard while it fades", async ({
	display,
}) => {
	await openStremio(display);
	await display.stopTime();
	const pictures: { opacity: number; opaque: boolean }[] = [];
	for (const seconds of [1, 1, 0.3, 0.25, 0.4, 0.2, 1]) {
		await display.pressGamepad([16]);
		await display.wait(0.02);
		await display.pressGamepad([]);
		pictures.push(
			...(await display.film(seconds, async () => ({
				opacity: await display.opacity(display.page.locator("#root > div")),
				opaque: (await display.getMachine()).windowOpaque,
			}))),
		);
	}
	const faded = pictures.filter(({ opacity }) => opacity < 1);
	expect(faded.length).toBeGreaterThan(0);
	expect(faded.every(({ opaque }) => !opaque)).toBe(true);
	expect(pictures.at(-1)).toEqual({ opacity: 1, opaque: true });
});

test("the home screen comes back when Stremio closes during a search", async ({
	display,
}) => {
	await openStremio(display);
	await display.pressGamepad([16]);
	await expect(getField(display)).toBeVisible();
	await display.pressGamepad([4, 5, 8, 9]);
	await expect(getField(display)).toHaveCount(0);
	await expect.poll(() => display.opacity(display.icon("YuriOS"))).toBe(1);
});

test("the Home button does nothing outside Stremio", async ({ display }) => {
	await display.pressGamepad([16]);
	await display.wait(1);
	await display.pressGamepad([]);
	await expect(getField(display)).toHaveCount(0);
	await display.press("Enter");
	await expect.poll(() => isYuriosVisible(display)).toBe(false);
	await display.pressGamepad([16]);
	await display.wait(1);
	expect(await isYuriosVisible(display)).toBe(false);
});

test("the home screen comes back when Stremio closes while the search closes", async ({
	display,
}) => {
	await openStremio(display);
	await display.pressGamepad([16]);
	await expect(getField(display)).toBeVisible();
	await display.wait(1);
	await display.pressGamepad([1]);
	await display.wait(0.2);
	await display.pressGamepad([4, 5, 8, 9]);
	await display.wait(1.5);
	expect(await isYuriosVisible(display)).toBe(true);
});

test("the home screen never shows when Home is pressed again and again", async ({
	display,
}) => {
	await openStremio(display);
	await display.stopTime();
	const pictures: number[][] = [];
	for (const seconds of [0.3, 0.25, 0.4, 0.45, 0.35, 0.2, 0.5, 0.45, 0.1, 1]) {
		await display.pressGamepad([16]);
		await display.wait(0.02);
		await display.pressGamepad([]);
		pictures.push(
			...(await display.film(seconds, () =>
				Promise.all([
					display.opacity(display.icon("YuriOS")),
					display.opacity(display.words("Moonlight")),
				]),
			)),
		);
	}
	expect(pictures.flat().every((opacity) => opacity === 0)).toBe(true);
	expect(await isYuriosVisible(display)).toBe(false);
	await display.pressGamepad([16]);
	await display.wait(1);
	expect(await display.opacity(getField(display))).toBe(1);
	expect(await isYuriosVisible(display)).toBe(true);
});
