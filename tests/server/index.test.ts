import { existsSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
	type ElectronApplication,
	_electron as electron,
	expect,
	test,
} from "@playwright/test";
import type { WifiNetwork } from "@/client/lib/api";
import { getIpAddress } from "@/server/api/system-info";
import { Display } from "@/tests/tools/browser";
import { createFolder, write, writeProgram } from "@/tests/tools/folder";

const WATCHES_THAT_END = { gdbus: "exit", ip: "exit" };

let app: ElectronApplication;
let home = "";

test.beforeEach(() => {
	home = createFolder();
});

test.afterEach(async () => {
	await app.close();
	rmSync(home, { recursive: true });
});

async function open(programs: Record<string, string> = {}): Promise<Display> {
	for (const [name, script] of Object.entries({
		...WATCHES_THAT_END,
		...programs,
	}))
		writeProgram(path.join(home, name), script);
	app = await electron.launch({
		args: ["."],
		env: {
			...process.env,
			HOME: home,
			RUNTIME_DIRECTORY: home,
			PATH: `${home}:${process.env.PATH}`,
		},
	});
	const display = new Display(await app.firstWindow());
	await expect
		.poll(() => existsSync(path.join(home, "ui-ready")), {
			timeout: test.info().timeout,
		})
		.toBe(true);
	return display;
}

function isWindowVisible(): Promise<boolean> {
	return app.evaluate(({ BrowserWindow }) =>
		BrowserWindow.getAllWindows().some((window) => window.isVisible()),
	);
}

function isWindowTransparent(): Promise<boolean> {
	return app.evaluate(async ({ BrowserWindow }) => {
		const [window] = BrowserWindow.getAllWindows();
		const picture = await window.capturePage();
		return (
			!picture.isEmpty() && picture.toBitmap().every((value) => value === 0)
		);
	});
}

test("the home screen shows the progress of an update", async () => {
	const display = await open({
		busctl: `echo '{"data": "Updating (50% complete)"}'`,
	});
	await expect(display.icon("Mise à jour en préparation")).toBeVisible();
	await expect(display.page.locator("[class*=arc]")).toHaveCSS(
		"stroke-dasharray",
		"62.5px, 100px",
	);
});

test("Options shows the kernel and the IP address", async () => {
	const display = await open({ lsblk: `echo '{"blockdevices": []}'` });
	await display.openOptions();
	await expect(display.words(os.release())).toBeVisible();
	await expect(display.words(getIpAddress() ?? "Pas de réseau")).toBeVisible();
});

test("the Bluetooth page shows the devices", async () => {
	const bluetoothctl = `echo "Device 00:00:00:00:00:01 Gamepad"; [ $1 ] || exec cat`;
	const display = await open({ bluetoothctl });
	await display.openOptions();
	await display.press("Enter");
	await expect(
		display.page.getByText(/^(Bluetooth indisponible|Gamepad)$/),
	).toBeVisible();
});

test("the Wi-Fi page shows the networks", async () => {
	const nmcli = `case "$*" in *SECURITY*) echo WPA2:Home ;; esac`;
	const display = await open({ nmcli });
	await display.openOptions();
	await display.press("ArrowDown", "Enter");
	await expect(
		display.page.getByText(/^(Wi-Fi indisponible|Home)$/),
	).toBeVisible();
});

for (const [name, program, ...keys] of [
	["Bluetooth", "bluetoothctl", "Enter"],
	["Wi-Fi", "gdbus", "ArrowDown", "Enter"],
])
	test(`the ${name} scan stops when its page closes`, async () => {
		const script = `case "$*" in devices*|*systemd1*) exit ;; esac
trap "touch $HOME/stopped" TERM
touch $HOME/scanning
until [ -e $HOME/stopped ]; do sleep 0.1; done`;
		const display = await open({ [program]: script });
		await display.openOptions();
		await display.press(...keys);
		await expect.poll(() => existsSync(`${home}/scanning`)).toBe(true);
		await display.press("Escape");
		await expect.poll(() => existsSync(`${home}/stopped`)).toBe(true);
	});

test("a tile shows that its app is being installed", async () => {
	const display = await open({ flatpak: "exit 1" });
	await display.press("Enter");
	await expect(display.message()).toHaveText(
		"Moonlight est en cours d'installation",
	);
});

test("the server receives all that the client sends", async () => {
	const program = "echo $@ >> $HOME/calls";
	const { page } = await open({
		bluetoothctl: program,
		nmcli: program,
		gapplication: program,
	});
	await page.evaluate(async () => {
		await window.api.connectBluetoothDevice("00:00:00:00:00:01");
		await window.api.connectWifiNetwork("Home", "secret");
		await window.api.openLink("com.stremio.Stremio", "stremio:///");
	});
	const calls = readFileSync(path.join(home, "calls"), "utf8");
	expect(calls).toContain("connect 00:00:00:00:00:01");
	expect(calls).toContain("device wifi connect Home password secret");
	expect(calls).toContain("launch com.stremio.Stremio stremio:///");
});

test("the client gets the new list before a Wi-Fi connection ends", async () => {
	const { page } = await open({ nmcli: "exit 0" });
	const wifiNetworks = await page.evaluate(async () => {
		let wifiNetworks: WifiNetwork[] | null | undefined;
		window.api.onWifiNetworksChange((networks) => {
			wifiNetworks = networks;
		});
		await window.api.connectWifiNetwork("Home");
		return wifiNetworks;
	});
	expect(wifiNetworks).toBeDefined();
});

test("YuriOS is ready even when the system is slow to answer", async () => {
	const slow = "exec sleep 10";
	await open({ busctl: slow, flatpak: slow });
});

test("YuriOS shows above an app without covering it, then hides again", async () => {
	const flatpak = `[ $1 = info ] && exit
until [ -e $HOME/closed ]; do sleep 0.1; done`;
	const display = await open({ flatpak });
	await display.press("Enter");
	await expect.poll(isWindowVisible).toBe(false);
	await display.page.evaluate(() => window.api.showWindow());
	expect(await isWindowVisible()).toBe(true);
	await expect.poll(isWindowTransparent).toBe(true);
	await display.page.evaluate(() => window.api.hideWindow());
	await expect.poll(isWindowVisible).toBe(false);
	write(`${home}/closed`);
	await expect.poll(isWindowVisible).toBe(true);
});

test("YuriOS is see-through only when it leaves the screen to an app", async () => {
	const getOpacity = () =>
		app.evaluate(({ BrowserWindow }) =>
			BrowserWindow.getAllWindows()[0].getOpacity(),
		);
	const display = await open({ flatpak: "[ $1 = info ] || sleep 1" });
	await expect.poll(getOpacity).toBe(1);
	await display.press("Enter");
	await expect.poll(isWindowVisible).toBe(false);
	expect(await getOpacity()).toBeLessThan(1);
	await expect.poll(isWindowVisible).toBe(true);
	await expect.poll(getOpacity).toBe(1);
});

test("YuriOS stays hidden while the machine turns off", async () => {
	const display = await open({ flatpak: "exit", systemctl: "echo stopping" });
	await display.press("Enter");
	await expect.poll(isWindowVisible).toBe(false);
	await display.wait(1);
	expect(await isWindowVisible()).toBe(false);
});

test("YuriOS fills the screen", async () => {
	await open();
	const isFullscreen = await app.evaluate(({ BrowserWindow }) =>
		BrowserWindow.getAllWindows()[0].isFullScreen(),
	);
	expect(isFullscreen).toBe(true);
});

test("YuriOS fits the screen when it starts, and when a screen is plugged in", async () => {
	await open({ "wlr-randr": "touch $HOME/fitted" });
	const isFitted = () => existsSync(`${home}/fitted`);
	await expect.poll(isFitted).toBe(true);
	rmSync(`${home}/fitted`);
	await app.evaluate(({ screen }) => screen.emit("display-added"));
	await expect.poll(isFitted).toBe(true);
});

test("the home screen waits until the screen is ready", async () => {
	await open({ "wlr-randr": "sleep 3; touch $HOME/fitted" });
	expect(existsSync(`${home}/fitted`)).toBe(true);
});

test("YuriOS stays awake behind an app", async () => {
	await open();
	const sleeps = await app.evaluate(({ BrowserWindow }) =>
		BrowserWindow.getAllWindows()[0].webContents.getBackgroundThrottling(),
	);
	expect(sleeps).toBe(false);
});

test("the gamepad closes an app", async () => {
	const display = await open({ flatpak: "[ $1 = info ] || sleep 60" });
	await display.press("Enter");
	await expect.poll(isWindowVisible).toBe(false);
	await display.pressGamepad([4, 5, 8, 9]);
	await expect.poll(isWindowVisible).toBe(true);
});

test.describe("YuriOS closes on an error", () => {
	async function waitForEnd(): Promise<string> {
		let output = "";
		const yurios = app.process();
		yurios.stderr?.on("data", (text) => {
			output += text;
		});
		await new Promise((resolve) => yurios.once("close", resolve));
		return output;
	}

	test("when the page crashes", async () => {
		await open();
		const errorOutput = waitForEnd();
		await app.evaluate(({ BrowserWindow }) => {
			const [window] = BrowserWindow.getAllWindows();
			setTimeout(() => window.webContents.forcefullyCrashRenderer());
		});
		expect(await errorOutput).toContain("The page is gone, ");
	});

	test("when the server has an error", async () => {
		await open();
		const errorOutput = waitForEnd();
		await app.evaluate(() => {
			setTimeout(() => {
				throw new Error("broken server");
			});
		});
		expect(await errorOutput).toContain("broken server");
	});

	test("when React has an error", async () => {
		const { page } = await open();
		const errorOutput = waitForEnd();
		await page.evaluate(() => {
			Node.prototype.appendChild = () => {
				throw new Error("broken page");
			};
			Node.prototype.insertBefore = Node.prototype.appendChild;
			setTimeout(() => {
				for (const key of ["ArrowRight", "ArrowRight", "Enter"])
					dispatchEvent(new KeyboardEvent("keydown", { key }));
			});
		});
		expect(await errorOutput).toContain("broken page");
	});
});
