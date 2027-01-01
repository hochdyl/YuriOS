import { expect, type Page } from "@playwright/test";
import { Display, test } from "@/tests/tools/browser";

async function openYuriOS(page: Page): Promise<Display> {
	await page.goto("/");
	const display = new Display(page);
	await expect(display.icon("YuriOS")).toBeVisible();
	await expect.poll(() => display.confirmUiReadyCalls()).toBe(1);
	return display;
}

test("in npm run dev, an app stays open for a moment", async ({ page }) => {
	const display = await openYuriOS(page);
	await display.press("Enter");
	await display.wait(2);
	expect(await display.confirmUiReadyCalls()).toBe(1);
	await expect.poll(() => display.confirmUiReadyCalls()).toBe(2);
});

test("in npm run dev, a device takes a moment to connect", async ({ page }) => {
	const display = await openYuriOS(page);
	await display.openOptions();
	await display.press("Enter");
	await expect(display.words("8BitDo Ultimate")).toBeVisible();
	await display.press("ArrowDown", "Enter");
	await display.wait(1);
	await expect(display.words("Connexion…")).toBeVisible();
	await expect(display.words("Connecté")).toHaveCount(2);
});

test("in npm run dev, a network takes a moment to connect with its password", async ({
	page,
}) => {
	const display = await openYuriOS(page);
	await display.openOptions();
	await display.press("ArrowDown", "Enter");
	await expect(display.words("Home")).toBeVisible();
	await display.press("Enter");
	const field = page.getByPlaceholder("Mot de passe");
	await expect(field).toBeVisible();
	await page.keyboard.type("password");
	await expect(field).toHaveValue("password");
	await display.press("Enter");
	await display.wait(1);
	await expect(display.words("Connexion…")).toBeVisible();
	await expect(display.words("Connecté")).toBeVisible();
});
