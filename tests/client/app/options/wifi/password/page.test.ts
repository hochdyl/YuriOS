import { expect } from "@playwright/test";
import { type Display, test } from "@/tests/tools/browser";

const HOME = { name: "Home", secured: true, saved: false, connected: false };

test.use({
	displayOptions: {
		tiles: "real",
		wifiNetworks: [HOME],
		wifiConnectionDuration: 60_000,
	},
});

test.beforeEach(async ({ display }) => {
	await display.openOptions();
	await display.press("ArrowDown", "Enter");
	await expect(display.words("Home")).toBeVisible();
	await display.press("Enter");
	await expect(getField(display)).toBeVisible();
});

const getField = (display: Display) =>
	display.page.getByPlaceholder("Mot de passe");

const [UP, DOWN, LEFT, RIGHT, OK] = [
	"ArrowUp",
	"ArrowDown",
	"ArrowLeft",
	"ArrowRight",
	"Enter",
];

test("the title shows the network", async ({ display }) => {
	await expect(display.words("Options›Wi-Fi›Home")).toBeVisible();
});

test("the selection moves key by key, and loops at the ends of a row", async ({
	display,
}) => {
	await display.press(OK, RIGHT, OK, DOWN, OK, LEFT, LEFT, OK, RIGHT, OK);
	await expect(getField(display)).toHaveValue("azs_q");
	await display.press(UP, UP, UP, UP, DOWN, OK);
	await display.press(...Array(6).fill(DOWN), RIGHT, OK);
	await expect(getField(display)).toHaveValue("azs_q1 ");
});

test("only the selected key has an outline", async ({ display }) => {
	const outlined = display.page.locator(
		"[class*=keyboard] [class*=box][class*=selected]",
	);
	await expect(outlined).toHaveText("a");
	await display.press(RIGHT);
	await expect(outlined).toHaveText("z");
	await expect(outlined).toHaveCSS("outline", /solid/);
});

test("the selected field has an outline, and the light behind it", async ({
	display,
}) => {
	const field = display.page.locator("[class*=box][class*=selected]", {
		has: getField(display),
	});
	await display.press(UP, UP);
	await expect(field).toBeVisible();
	await display.wait(1);
	const { x, y } = await display.place(field);
	const light = await display.place(display.page.locator("[class*=light]"));
	expect(Math.abs(light.x - x)).toBeLessThan(2);
	expect(Math.abs(light.y - y)).toBeLessThan(2);
});

test("the selection moves through the wide keys", async ({ display }) => {
	await display.press(OK, DOWN, DOWN, DOWN, RIGHT, OK, RIGHT, UP, OK);
	await expect(getField(display)).toHaveValue("a .");
});

test("the wide keys line up with the keys above", async ({ display }) => {
	const getEdges = async (name: string) => {
		const key = display.page.locator("[class*=box]", {
			has: display.words(name),
		});
		const { x = 0, width = 0 } = (await key.boundingBox()) ?? {};
		return { left: Math.round(x), right: Math.round(x + width) };
	};
	for (const [wide, first, last] of [
		["#+=", "q", "s"],
		["Espace", "d", "j"],
		["Se connecter", "k", "_"],
	]) {
		const { left } = await getEdges(first);
		const { right } = await getEdges(last);
		expect(await getEdges(wide)).toEqual({ left, right });
	}
});

test("the erase key erases", async ({ display }) => {
	await display.press(OK, OK, UP, LEFT, OK);
	await expect(getField(display)).toHaveValue("a");
	await display.press(OK, OK);
	await expect(getField(display)).toHaveValue("");
});

test("the X button erases without leaving the key", async ({ display }) => {
	await display.press(OK, RIGHT, OK);
	await expect(getField(display)).toHaveValue("az");
	await display.pressGamepad([2]);
	await expect(getField(display)).toHaveValue("a");
	await display.press(OK);
	await expect(getField(display)).toHaveValue("az");
});

test("the Delete key of a real keyboard erases after the cursor", async ({
	display,
}) => {
	await display.page.keyboard.type("abc");
	await display.page.keyboard.press("Home");
	await display.page.keyboard.press("Delete");
	await expect(getField(display)).toHaveValue("bc");
});

test("capital letters stay on until the key is pressed again", async ({
	display,
}) => {
	await display.press(DOWN, DOWN, OK, UP, UP, OK, RIGHT, OK);
	await expect(getField(display)).toHaveValue("AZ");
	await display.press(LEFT, DOWN, DOWN, OK, UP, UP, OK);
	await expect(getField(display)).toHaveValue("AZa");
});

test("the capital letters key is lit only while it is on", async ({
	display,
}) => {
	const key = display.page.locator("[class*=box]", {
		has: display.page.getByAltText("Majuscules"),
	});
	const unlit = await key.evaluate(
		(box) => getComputedStyle(box).backgroundColor,
	);
	await display.press(DOWN, DOWN, OK, DOWN);
	await expect(key).not.toHaveClass(/selected/);
	await expect(key).not.toHaveCSS("background-color", unlit);
	await display.press(OK);
	await expect(key).toHaveCSS("background-color", unlit);
});

test("every special character can be typed", async ({ display }) => {
	await display.press(DOWN, DOWN, DOWN, OK, UP, UP, UP, UP);
	for (let row = 0; row < 3; row++) {
		await display.press(DOWN);
		for (let key = 0; key < 11; key++) await display.press(OK, RIGHT);
	}
	await expect(getField(display)).toHaveValue(
		"!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~",
	);
});

test("the network connects only once a password is typed", async ({
	display,
}) => {
	await display.press(DOWN, DOWN, DOWN, LEFT, OK);
	await display.wait(0.5);
	await expect(getField(display)).toBeVisible();
	await display.press(UP, OK, DOWN, OK);
	await expect(getField(display)).toHaveCount(0);
	await expect(display.words("Connexion…")).toBeVisible();
});

test("the connect key stays pale until a password is typed", async ({
	display,
}) => {
	const getOpacity = () => display.opacity(display.words("Se connecter"));
	await display.press(DOWN, DOWN, DOWN, LEFT);
	await display.wait(1);
	expect(await getOpacity()).toBeLessThan(0.5);
	await display.press(UP, OK, DOWN);
	await expect.poll(getOpacity).toBe(1);
});

test("a real keyboard types and erases", async ({ display }) => {
	await display.press("P", " ", "1", "!", "Backspace");
	await expect(getField(display)).toHaveValue("P 1");
	await display.press("Backspace", "Backspace", "Backspace", "Backspace");
	await expect(getField(display)).toHaveValue("");
});

test("a character made with two keys can be typed", async ({ display }) => {
	await display.page.evaluate(() =>
		document.activeElement?.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Dead", bubbles: true }),
		),
	);
	await display.page.keyboard.insertText("ê");
	await expect(getField(display)).toHaveValue("ê");
});

test("a password is not underlined as a mistake", async ({ display }) => {
	await expect(getField(display)).toHaveAttribute("spellcheck", "false");
});

test("a real keyboard always types at the end", async ({ display }) => {
	await display.press("a", "b", LEFT, UP, "c");
	await expect(getField(display)).toHaveValue("abc");
});

test("Enter connects after a password typed with a real keyboard", async ({
	display,
}) => {
	await display.press("p", "a", "s", "s", OK);
	await expect(getField(display)).toHaveCount(0);
	await expect(display.words("Connexion…")).toBeVisible();
});

test("Enter held down in an empty password does nothing", async ({
	display,
}) => {
	await display.press(UP, UP);
	await expect(getField(display)).toBeFocused();
	await display.page.keyboard.down(OK);
	await display.page.keyboard.down(OK);
	await display.wait(0.5);
	await expect(getField(display)).toBeFocused();
});

test("a real keyboard types nothing behind a popup", async ({ display }) => {
	await display.updateMachine({ systemUpdate: "startFailed" });
	await expect(display.popup()).toBeVisible();
	await display.press("a", " ");
	await expect(display.popup()).toHaveCount(0);
	await expect(getField(display)).toHaveValue("");
	await display.press("a");
	await expect(getField(display)).toHaveValue("a");
});

test("the password can still be typed after a popup", async ({ display }) => {
	await display.press("p");
	await display.updateMachine({ systemUpdate: "startFailed" });
	await expect(display.popup()).toBeVisible();
	await display.press(OK);
	await expect(display.popup()).toHaveCount(0);
	await display.press("a", DOWN, DOWN, OK);
	await expect(getField(display)).toHaveValue("paa");
});

test("back returns to the list without connecting", async ({ display }) => {
	await display.press(OK, "Escape");
	await expect(getField(display)).toHaveCount(0);
	await expect(display.words("Nouveau")).toBeVisible();
	await expect(display.words("Connexion…")).toHaveCount(0);
});

test("the longest password fits on one line", async ({ display }) => {
	await display.press(...Array(63).fill(OK));
	const inside = await getField(display).evaluate(
		(line) => line.scrollWidth <= line.clientWidth,
	);
	expect(inside).toBe(true);
});
