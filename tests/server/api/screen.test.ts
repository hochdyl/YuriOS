import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { fitScreen } from "@/server/api/screen";
import { test } from "@/tests/tools/unit";

const SCREEN = {
	name: "HDMI-A-1",
	modes: [
		{ width: 3440, height: 1440, refresh: 120 },
		{ width: 2560, height: 1440, refresh: 30, current: true },
		{ width: 2560, height: 1440, refresh: 60 },
		{ width: 2560, height: 1440, refresh: 59.94 },
		{ width: 2560, height: 1080, refresh: 120 },
	],
};

test.use({
	programs: {
		"wlr-randr": `if [ "$*" = --json ]; then exec echo '${JSON.stringify([SCREEN])}'; fi
echo "$*" >> calls`,
	},
});

test("a screen takes its fastest speed, and shows everything as big as in Full HD", async ({
	computer,
}) => {
	await fitScreen();
	expect(readFileSync(`${computer.folder}/calls`, "utf8")).toBe(
		"--output=HDMI-A-1 --mode=2560x1440@60Hz --scale=1.3333333333333333\n",
	);
});

test("a screen is ready 3 seconds after it changes its speed", async () => {
	const start = performance.now();
	await fitScreen();
	expect(performance.now() - start).toBeGreaterThan(2990);
});

test.describe("on a screen that starts at its fastest speed", () => {
	const modes = [{ width: 3840, height: 2160, refresh: 60, current: true }];
	test.use({
		programs: {
			"wlr-randr": `echo '${JSON.stringify([{ ...SCREEN, modes }])}'`,
		},
	});

	test("YuriOS shows at once", async () => {
		const start = performance.now();
		await fitScreen();
		expect(performance.now() - start).toBeLessThan(1000);
	});
});
