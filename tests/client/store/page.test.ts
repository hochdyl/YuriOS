import { expect } from "@playwright/test";
import { createElement } from "react";
import type { Tile } from "@/client/app/tile";
import {
	closePage,
	openPage,
	removeAllPages,
	usePageStore,
} from "@/client/store/page";
import { test } from "@/tests/tools/unit";

const getPages = () => usePageStore.getState().pages;
const open = (title: string) =>
	openPage(createElement("div"), title, {} as Tile);
const getTitles = () =>
	getPages().map(
		(page) => `${page.title}${page.isClosing ? " (closing)" : ""}`,
	);

test.beforeEach(() => {
	removeAllPages();
	open("Options");
	open("Bluetooth");
	getPages()[1].openingProgress.set(0.3);
	closePage();
});

test("a page opened while another one closes takes its place", () => {
	open("Wi-Fi");
	expect(getTitles()).toEqual(["Options", "Wi-Fi"]);
	expect(getPages()[1].openingProgress.get()).toBe(0.3);
});

test("a page opens again after two quick backs", () => {
	closePage();
	open("Options");
	expect(getTitles()).toEqual(["Options", "Bluetooth (closing)"]);
});

test("back does nothing when no page is open", async () => {
	removeAllPages();
	await expect(closePage()).resolves.toBeUndefined();
});
