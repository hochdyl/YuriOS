import { expect } from "@playwright/test";
import type { Disk } from "@/client/lib/api";
import { type Display, test } from "@/tests/tools/browser";

test.use({ displayOptions: { tiles: "real" } });

test("a message says that the restart failed", async ({ display }) => {
	await display.updateMachine({ commandSucceeds: false });
	await display.openOptions();
	await display.press("ArrowDown", "ArrowDown", "Enter");
	await expect(display.message()).toHaveText("!La box n'a pas pu redémarrer");
});

test("the message goes away when Options opens again", async ({ display }) => {
	await display.updateMachine({ commandSucceeds: false });
	await display.openOptions();
	await display.stopTime();
	await display.press("ArrowDown", "ArrowDown", "Enter");
	await display.wait(3);
	await expect(display.message()).toBeVisible();
	await display.press("Enter");
	await display.wait(1);
	await expect(display.message()).toHaveCount(0);
});

test("Options closes after a restart", async ({ display }) => {
	await display.openOptions();
	await display.press("ArrowDown", "ArrowDown", "Enter");
	await expect(display.words("Noyau Linux")).toHaveCount(0);
});

test("down stops at the last button", async ({ display }) => {
	await display.openOptions();
	await display.press(...Array(6).fill("ArrowDown"), "Enter");
	await expect.poll(() => display.commands()).toEqual(["systemctl reboot"]);
});

test("Bluetooth opens its page, and back returns to Options", async ({
	display,
}) => {
	const getOptionsOpacity = () => display.opacity(display.words("Noyau Linux"));
	await display.openOptions();
	await expect.poll(getOptionsOpacity).toBe(1);
	await display.press("Enter");
	await expect(display.words("Bluetooth indisponible")).toBeVisible();
	await expect.poll(getOptionsOpacity).toBe(0);
	await display.press("Escape");
	await expect(display.words("Bluetooth indisponible")).toHaveCount(0);
	await expect.poll(getOptionsOpacity).toBeGreaterThan(0);
});

test("Options shows the system information", async ({ display }) => {
	await display.openOptions();
	for (const words of [
		"2026.12.23.1",
		"6.18.1-arch1-1",
		"192.168.1.20",
		"401 Go libres sur 500 Go",
		"88 Go",
	]) {
		await expect(display.words(words)).toBeVisible();
	}
});

test("the IP address follows the network", async ({ display }) => {
	await display.openOptions();
	await expect(display.words("192.168.1.20")).toBeVisible();
	await display.updateMachine({ ipAddress: null });
	await expect(display.words("Pas de réseau")).toBeVisible();
	await display.updateMachine({ ipAddress: "192.168.1.30" });
	await expect(display.words("192.168.1.30")).toBeVisible();
});

test("the disk is hidden outside the machine", async ({ display }) => {
	await display.updateMachine({ disk: undefined });
	await display.openOptions();
	await expect(display.words("Disque")).toHaveCount(0);
});

const DISK: Disk = {
	totalSize: 500e9,
	bootSize: 1e9,
	systemVersions: [
		{ name: "current", size: 5e9 },
		{ name: "next", size: 5e9 },
	],
	dataSize: 88e9,
	freeSize: 401e9,
};
const getParts = (display: Display) =>
	display.page.locator("[class*=legend] > div");
const getBarParts = (display: Display) =>
	display.page.locator("[class*=disk] [class*=bar] > div");

test("each part of the disk has its own color", async ({ display }) => {
	await display.openOptions();
	await expect(getParts(display)).toHaveText([
		"Démarrage1 Go",
		"Version actuelle5 Go",
		"Version précédente5 Go",
		"Données88 Go",
	]);
	const colors = await getParts(display)
		.locator("[class*=color]")
		.evaluateAll((squares) =>
			squares.map((square) => getComputedStyle(square).backgroundColor),
		);
	expect(new Set(colors).size).toBe(4);
});

test("the cards are aligned with the first button", async ({ display }) => {
	await display.openOptions();
	await display.stopTime();
	const [button, cards] = await Promise.all(
		[
			display.page.locator("[class*=box]").first(),
			display.page.locator("[class*=cards]"),
		].map((each) => display.place(each)),
	);
	expect(cards.y - cards.size / 2).toBeCloseTo(button.y - button.size / 2, 0);
});

test("the buttons and the cards have the same width", async ({ display }) => {
	await display.openOptions();
	const [button, cards] = await Promise.all([
		display.page.locator("[class*=box]").first().boundingBox(),
		display.page.locator("[class*=cards]").boundingBox(),
	]);
	expect(button?.width).toBeGreaterThan(0);
	expect(cards?.width).toBe(button?.width);
});

test("the cards rise when Options opens, and fade out when it closes", async ({
	display,
}) => {
	const cards = display.page.locator("[class*=cards]");
	await display.stopTime();
	await display.openOptions();
	const start = await display.place(cards);
	await display.wait(1);
	expect(start.y).toBeGreaterThan((await display.place(cards)).y);
	expect(await display.opacity(cards)).toBe(1);
	await display.press("Escape");
	const opacities = await display.film(0.4, () => display.opacity(cards));
	expect(opacities.some((opacity) => opacity > 0 && opacity < 1)).toBe(true);
});

test("the disk shows the next version", async ({ display }) => {
	await display.updateMachine({ disk: DISK });
	await display.openOptions();
	await expect(getParts(display).nth(2)).toHaveText("Prochaine version5 Go");
});

test("the bar shows the color and the size of each part of the disk", async ({
	display,
}) => {
	await display.updateMachine({ disk: DISK });
	await display.openOptions();
	await expect(getBarParts(display)).toHaveCount(5);
	const parts = await getBarParts(display).evaluateAll((parts) =>
		parts.map((part) => ({
			color: getComputedStyle(part).backgroundColor,
			width: part.getBoundingClientRect().width,
		})),
	);
	const colors = parts.map(({ color }) => color);
	expect(colors).not.toContain("rgba(0, 0, 0, 0)");
	expect(new Set(colors).size).toBe(5);
	const [boot, currentVersion, , data, free] = parts;
	expect(boot.width).toBeLessThan(currentVersion.width / 1.5);
	expect(free.width / data.width).toBeCloseTo(401 / 88, 1);
});

test("a full disk has no free part", async ({ display }) => {
	await display.updateMachine({
		disk: { ...DISK, dataSize: 488.8e9, freeSize: 0.2e9 },
	});
	await display.openOptions();
	await expect(display.words("0 Go libres sur 500 Go")).toBeVisible();
	await expect(getBarParts(display)).toHaveCount(4);
});

test("only the selected button has an outline", async ({ display }) => {
	const outlined = display.page.locator("[class*=box][class*=selected]");
	await display.openOptions();
	await expect(outlined).toContainText("Bluetooth");
	await display.press("ArrowDown");
	await expect(outlined).toContainText("Wi-Fi");
	await expect(outlined).toHaveCSS("outline", /solid/);
});

test("the selection moves without an animation", async ({ display }) => {
	await display.openOptions();
	await display.stopTime();
	const restart = display.words("Redémarrer");
	expect(await display.opacity(restart)).toBe(0.75);
	await display.press("ArrowDown", "ArrowDown");
	const pictures = await display.film(0.5, () => display.opacity(restart));
	expect(new Set(pictures)).toEqual(new Set([1]));
});

test("the arrow of the selected button is brighter", async ({ display }) => {
	await display.openOptions();
	await display.stopTime();
	const getArrowOpacities = () =>
		Promise.all(
			["Bluetooth", "Wi-Fi"].map((title) =>
				display.opacity(display.words(title).locator("..").locator("img")),
			),
		);
	expect(await getArrowOpacities()).toEqual([1, 0.5]);
	await display.press("ArrowDown");
	expect(await getArrowOpacities()).toEqual([0.5, 1]);
});

test("restart shows the state of the update", async ({ display }) => {
	await display.openOptions();
	await expect(display.words("Redémarrer la box")).toBeVisible();
	await display.updateMachine({ systemUpdate: "preparing" });
	await expect(display.words("Nouvelle version en préparation")).toBeVisible();
	const rings = display.page.locator("[class*=spinner]");
	await expect(rings).toHaveCount(2);
	expect(await display.hasEndlessAnimation()).toBe(true);
	await display.updateMachine({ systemUpdate: "preparationFailed" });
	await expect(rings).toHaveCount(0);
	await expect(
		display.words("La mise à jour a échoué, redémarrer pour réessayer"),
	).toBeVisible();
	await expect(display.badge()).toHaveCount(0);
	await display.updateMachine({ systemUpdate: "ready" });
	await expect(rings).toHaveCount(0);
	await expect(display.words("Une nouvelle version est prête")).toBeVisible();
	await expect(display.badge()).toHaveCount(2);
});

test("the ring of an update turns, then fills up", async ({ display }) => {
	await display.openOptions();
	await display.updateMachine({ systemUpdate: "preparing" });
	const arcs = display.page.locator("[class*=arc]");
	await expect(arcs).toHaveCount(2);
	expect(await display.hasEndlessAnimation()).toBe(true);
	await display.updateMachine({ preparationProgress: 0.4 });
	for (const arc of await arcs.all())
		await expect(arc).toHaveCSS("stroke-dasharray", "40px, 100px");
	for (const ring of await arcs.locator("..").all())
		await expect(ring).toHaveCSS("transform", "matrix(0, -1, 1, 0, 0, 0)");
	expect(await display.hasEndlessAnimation()).toBe(false);
});

test("the ring of an update finishes its turn before it fills up", async ({
	display,
}) => {
	await display.updateMachine({ systemUpdate: "preparing" });
	const arc = display.page.locator("[class*=arc]");
	await expect(arc).toBeVisible();
	await display.wait(1);
	await display.page.evaluate(() => {
		for (const animation of document.getAnimations()) animation.pause();
	});
	await display.updateMachine({ preparationProgress: 0.4 });
	await display.wait(1);
	await expect(arc).toHaveCSS("stroke-dasharray", "30px, 100px");
	expect(await display.hasEndlessAnimation()).toBe(true);
});

test("the ring of an update goes from its turn to the download without a jump", async ({
	display,
}) => {
	await display.updateMachine({ systemUpdate: "preparing" });
	const arc = display.page.locator("[class*=arc]");
	await expect(arc).toBeVisible();
	await display.updateMachine({ preparationProgress: 0.9 });
	const getFirstLength = () =>
		arc.evaluate((element) => {
			const [transition] = element.getAnimations();
			if (!(transition?.effect instanceof KeyframeEffect)) return;
			return transition.effect.getKeyframes()[0].strokeDasharray;
		});
	await expect.poll(getFirstLength, { intervals: [100] }).toBe("30px, 100px");
});

test("the ring of an update that has already started fills up at once", async ({
	display,
}) => {
	await display.updateMachine({
		systemUpdate: "preparing",
		preparationProgress: 0.4,
	});
	await expect(display.page.locator("[class*=arc]")).toBeVisible();
	expect(await display.hasEndlessAnimation()).toBe(false);
});

test("the ring of an update shows without an animation", async ({
	display,
}) => {
	await display.openOptions();
	await display.stopTime();
	await display.updateMachine({ systemUpdate: "preparing" });
	const ring = display.page.locator("[class*=spinner]").first();
	await expect(ring).toBeVisible();
	expect(await display.opacity(ring)).toBe(1);
});
