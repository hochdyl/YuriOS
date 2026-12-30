import { expect, type Locator } from "@playwright/test";
import type { WifiNetwork } from "@/client/lib/api";
import { type Display, test } from "@/tests/tools/browser";

test.use({ displayOptions: { tiles: "real" } });

const createNetwork = (
	name: string,
	more?: Partial<WifiNetwork>,
): WifiNetwork => ({
	name,
	secured: true,
	saved: false,
	connected: false,
	...more,
});

async function openWifi(
	display: Display,
	networks: WifiNetwork[] | null,
): Promise<void> {
	await display.updateMachine({ wifiNetworks: networks });
	await display.openOptions();
	await display.press("ArrowDown", "Enter");
}

const getConnectedName = async (display: Display) =>
	(await display.getMachine()).wifiNetworks?.find(({ connected }) => connected)
		?.name;

const TO_SUBMIT = ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowLeft", "Enter"];

const getKeyboard = (display: Display) => display.words("Espace");

test("Wi-Fi is unavailable, then available", async ({ display }) => {
	await openWifi(display, null);
	await expect(display.words("Wi-Fi indisponible")).toBeVisible();
	await expect.poll(() => display.hasEndlessAnimation()).toBe(false);
	await display.updateMachine({ wifiNetworks: [] });
	await expect(display.words("Aucun réseau trouvé")).toBeVisible();
	await expect(display.words("Wi-Fi indisponible")).toHaveCount(0);
	expect(await display.hasEndlessAnimation()).toBe(true);
});

test("nothing is unavailable before the first answer", async ({ display }) => {
	await display.updateMachine({ serverDelay: 2000 });
	await openWifi(display, []);
	await expect(display.words("Aucun réseau trouvé")).toBeVisible({
		timeout: 1000,
	});
});

test("the icon and the text of an empty list are as high as the third button", async ({
	display,
}) => {
	const getHeight = async (locator: Locator) =>
		Math.round((await display.place(locator)).y);
	await openWifi(
		display,
		["1", "2", "3", "4", "5"].map((name) => createNetwork(name)),
	);
	await display.wait(1);
	const third = display.page.locator("[class*=box]", {
		has: display.words("3"),
	});
	const height = await getHeight(third);
	expect(await getHeight(display.page.locator("[class*=waves] + img"))).toBe(
		height,
	);
	await display.updateMachine({ wifiNetworks: [] });
	await display.wait(1);
	expect(await getHeight(display.words("Aucun réseau trouvé"))).toBe(height);
});

test("the waves of a scan spread far around the icon", async ({ display }) => {
	await openWifi(display, []);
	const wave = display.page.locator("[class*=waves] circle").first();
	await expect
		.poll(async () => (await display.place(wave)).size)
		.toBeGreaterThan(400);
});

test("the page scans only while it is open", async ({ display }) => {
	await openWifi(display, []);
	await expect
		.poll(async () => (await display.getMachine()).scanningWifi)
		.toBe(true);
	await display.press("Escape");
	await expect
		.poll(async () => (await display.getMachine()).scanningWifi)
		.toBe(false);
});

test("the last networks show when the page opens again", async ({
	display,
}) => {
	await openWifi(display, [createNetwork("Home")]);
	await expect(display.words("Home")).toBeVisible();
	await display.press("Escape");
	await expect(display.words("Home")).toHaveCount(0);
	await display.updateMachine({
		wifiNetworks: [createNetwork("Neighbor")],
		serverDelay: 2000,
	});
	await display.press("Enter");
	await display.wait(1);
	await expect(display.words("Home")).toBeVisible();
	await expect(display.words("Home")).toHaveCount(0);
	await expect(display.words("Neighbor")).toBeVisible();
});

test("the connected network comes first, then the saved ones, then the strongest", async ({
	display,
}) => {
	await openWifi(display, [
		createNetwork("Neighbor"),
		createNetwork("Library", { secured: false }),
		createNetwork("Holidays", { saved: true }),
		createNetwork("Home", { saved: true, connected: true }),
	]);
	await expect(
		display.page.getByText(/^(Home|Holidays|Neighbor|Library)$/),
	).toHaveText(["Home", "Holidays", "Neighbor", "Library"]);
	for (const words of [
		"Connecté",
		"Enregistré",
		"Nouveau",
		"Nouveau, sans mot de passe",
	])
		await expect(display.words(words)).toBeVisible();
});

test("when the selected network is gone, another one is selected", async ({
	display,
}) => {
	const saved = ["A", "B", "C", "D"].map((name) =>
		createNetwork(name, { saved: true }),
	);
	await display.updateMachine({ wifiConnectionSucceeds: false });
	await openWifi(display, saved);
	await expect(display.words("D")).toBeVisible();
	await display.press("ArrowDown", "ArrowDown");
	for (const [gone, networks, selected] of [
		["C", saved.toSpliced(2, 1), "D"],
		["D", saved.slice(0, 2), "B"],
	] as const) {
		await display.updateMachine({ wifiNetworks: networks });
		await expect(display.words(gone)).toHaveCount(0);
		await display.press("Enter");
		await expect(display.popup()).toContainText(`se connecter à ${selected}`);
		await display.press("Enter");
		await expect(display.popup()).toHaveCount(0);
	}
});

test("the selection stays on its row when its network moved, then went away", async ({
	display,
}) => {
	const createSaved = (names: string) =>
		[...names].map((name) => createNetwork(name, { saved: true }));
	await display.updateMachine({ wifiConnectionSucceeds: false });
	await openWifi(display, createSaved("ABC"));
	await expect(display.words("C")).toBeVisible();
	await display.press("ArrowDown");
	await display.updateMachine({ wifiNetworks: createSaved("NABC") });
	await expect(display.words("N")).toBeVisible();
	await display.updateMachine({ wifiNetworks: createSaved("NAC") });
	await expect(display.words("B")).toHaveCount(0);
	await display.press("Enter");
	await expect(display.popup()).toContainText("se connecter à C");
});

test("a new network asks for its password, then connects", async ({
	display,
}) => {
	await display.updateMachine({
		wifiPassword: "a",
		wifiConnectionDuration: 1500,
	});
	await openWifi(display, [createNetwork("Home")]);
	await expect(display.words("Nouveau")).toBeVisible();
	await display.press("Enter");
	await expect(getKeyboard(display)).toBeVisible();
	await display.press("Enter", ...TO_SUBMIT);
	await expect(getKeyboard(display)).toHaveCount(0);
	await expect(display.words("Connexion…")).toBeVisible();
	await expect(display.words("Connecté")).toBeVisible();
	await expect(display.words("Connexion…")).toHaveCount(0);
	await expect(display.popup()).toHaveCount(0);
});

test("a network stays saved when another one connects", async ({ display }) => {
	await display.updateMachine({ wifiPassword: "a" });
	await openWifi(display, [
		createNetwork("Home"),
		createNetwork("Library", { secured: false }),
	]);
	await expect(display.words("Home")).toBeVisible();
	await display.press("Enter");
	await expect(getKeyboard(display)).toBeVisible();
	await display.press("Enter", ...TO_SUBMIT);
	await expect(display.words("Connecté")).toBeVisible();
	await display.press("ArrowDown", "Enter");
	await expect(display.words("Enregistré")).toBeVisible();
	await expect(display.words("Connecté")).toBeVisible();
});

test("a wrong password shows a popup, then is asked again", async ({
	display,
}) => {
	await openWifi(display, [createNetwork("Home")]);
	await expect(display.words("Nouveau")).toBeVisible();
	await display.press("Enter");
	await expect(getKeyboard(display)).toBeVisible();
	await display.press("Enter", ...TO_SUBMIT);
	await expect(display.popup()).toContainText(
		"La box n'a pas pu se connecter à Home",
	);
	await expect(display.popup()).toContainText("Vérifier le mot de passe");
	await expect(getKeyboard(display)).toHaveCount(0);
	await display.press("Enter");
	await expect(display.popup()).toHaveCount(0);
	await display.press("Enter");
	await expect(getKeyboard(display)).toBeVisible();
	await expect(display.page.getByPlaceholder("Mot de passe")).toHaveValue("");
});

for (const [title, state] of [
	["a saved network", { saved: true }],
	["an open network", { secured: false }],
] as const)
	test(`${title} connects without a password`, async ({ display }) => {
		await openWifi(display, [createNetwork("Home", state)]);
		await expect(display.words("Home")).toBeVisible();
		await display.press("Enter");
		await expect(display.words("Connecté")).toBeVisible();
	});

test("a popup says that a network is too far", async ({ display }) => {
	await display.updateMachine({ wifiConnectionSucceeds: false });
	await openWifi(display, [createNetwork("Home", { saved: true })]);
	await expect(display.words("Enregistré")).toBeVisible();
	await display.press("Enter");
	await expect(display.popup()).toContainText(
		"Vérifier que le réseau est allumé et à proximité",
	);
});

test("the popup of a failed connection shows the Wi-Fi icon", async ({
	display,
}) => {
	await display.updateMachine({ wifiConnectionSucceeds: false });
	await openWifi(display, [createNetwork("Home", { saved: true })]);
	await expect(display.words("Enregistré")).toBeVisible();
	const wifiIcon = await display.page
		.locator("[class*=waves] + img")
		.evaluate((icon: HTMLImageElement) => icon.src);
	await display.press("Enter");
	await expect(display.popup().locator("img")).toHaveJSProperty(
		"src",
		wifiIcon,
	);
});

test("a saved network asks for its password again when it changed", async ({
	display,
}) => {
	await openWifi(display, [createNetwork("Home", { saved: true })]);
	await expect(display.words("Enregistré")).toBeVisible();
	await display.page.evaluate((forgotten) => {
		window.api.connectWifiNetwork = async () => {
			window.updateMachine({ wifiNetworks: [forgotten] });
			return "wrongPassword";
		};
	}, createNetwork("Home"));
	await display.press("Enter");
	await expect(display.popup()).toContainText("Vérifier le mot de passe");
	await display.press("Enter");
	await expect(display.popup()).toHaveCount(0);
	await display.press("Enter");
	await expect(getKeyboard(display)).toBeVisible();
});

test("a connection continues after the page closes, one at a time", async ({
	display,
}) => {
	await display.updateMachine({ wifiConnectionDuration: 4000 });
	await openWifi(display, [
		createNetwork("Home", { saved: true }),
		createNetwork("Holidays", { saved: true }),
	]);
	await expect(display.words("Home")).toBeVisible();
	await display.press("Enter");
	await expect(display.words("Connexion…")).toBeVisible();
	await display.press("Escape");
	await expect(display.words("Home")).toHaveCount(0);
	await display.press("Enter");
	await expect(display.words("Connexion…")).toBeVisible();
	await display.press("ArrowDown", "Enter");
	await expect(display.words("Enregistré")).toBeVisible();
	await expect(display.words("Connecté")).toBeVisible();
	await expect(display.words("Connexion…")).toHaveCount(0);
	await display.wait(1.5);
	expect(await getConnectedName(display)).toBe("Home");
});

test("a press on the connected network does nothing", async ({ display }) => {
	await display.updateMachine({ wifiConnectionDuration: 2000 });
	await openWifi(display, [
		createNetwork("Home", { saved: true, connected: true }),
		createNetwork("Holidays", { saved: true }),
	]);
	await expect(display.words("Connecté")).toBeVisible();
	await display.press("Enter");
	await display.wait(0.5);
	expect(await display.words("Connexion…").count()).toBe(0);
	await display.press("ArrowDown", "Enter");
	await expect(display.words("Connexion…")).toBeVisible();
	await expect(display.words("Enregistré")).toBeVisible();
	await expect(display.words("Connecté")).toHaveCount(1);
});
