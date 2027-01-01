import path from "node:path";
import { app, BrowserWindow, ipcMain, screen } from "electron";
import type { Api } from "@/client/lib/api";
import {
	connectBluetoothDevice,
	startBluetoothScan,
	stopBluetoothScan,
} from "./api/bluetooth.ts";
import {
	openLink,
	runCommand,
	stopCommand,
	waitWhileSystemStops,
} from "./api/commands.ts";
import { watchAppInstallProgress } from "./api/flathub.ts";
import { fitScreen } from "./api/screen.ts";
import { getSystemInfo, watchIpAddress } from "./api/system-info.ts";
import { confirmUiReady, watchSystemUpdate } from "./api/update.ts";
import {
	connectWifiNetwork,
	getWifiNetworks,
	startWifiScan,
	stopWifiScan,
} from "./api/wifi.ts";

const SEE_THROUGH_OPACITY = 0.999;

process.on("uncaughtException", (error) => {
	console.error(error);
	app.exit();
});

app.whenReady().then(() => {
	screen.on("display-added", fitScreen);

	const window = new BrowserWindow({
		fullscreen: true,
		backgroundColor: "#00000000",
		webPreferences: {
			preload: path.join(import.meta.dirname, "../dist/bridge.js"),
			backgroundThrottling: false,
		},
	});

	window.webContents.on("render-process-gone", (_event, { reason }) => {
		throw new Error(`The page is gone, ${reason}`);
	});

	window.webContents.on("console-message", ({ message }) => {
		console.error(message);
	});

	const sendToClient = (channel: string, ...values: unknown[]) =>
		window.webContents.send(channel, ...values);

	const api: Omit<Api, `on${string}`> = {
		fitScreen,
		watchSystemUpdate: () =>
			watchSystemUpdate((...update) => sendToClient("systemUpdate", ...update)),
		watchIpAddress: () =>
			watchIpAddress((ipAddress) => sendToClient("ipAddress", ipAddress)),
		watchAppInstallProgress: (appId) =>
			watchAppInstallProgress(appId, (progress) =>
				sendToClient(appId, progress),
			),
		runCommand: async (command) => {
			const commandSucceeded = await runCommand(command);
			await waitWhileSystemStops();
			return commandSucceeded;
		},
		stopCommand,
		openLink,
		showWindow: () => window.show(),
		hideWindow: () => window.hide(),
		setWindowOpaque: (opaque) =>
			window.setOpacity(opaque ? 1 : SEE_THROUGH_OPACITY),
		confirmUiReady,
		getSystemInfo,
		startBluetoothScan: () =>
			startBluetoothScan((devices) =>
				sendToClient("bluetoothDevices", devices),
			),
		stopBluetoothScan,
		connectBluetoothDevice,
		startWifiScan: () =>
			startWifiScan((networks) => sendToClient("wifiNetworks", networks)),
		stopWifiScan,
		connectWifiNetwork: async (name, password) => {
			const connectionResult = await connectWifiNetwork(name, password);
			sendToClient("wifiNetworks", await getWifiNetworks());
			return connectionResult;
		},
	};
	for (const [name, answer] of Object.entries(api))
		ipcMain.handle(name, (_event, ...params) =>
			Reflect.apply(answer, null, params),
		);

	window.loadFile(path.join(import.meta.dirname, "../dist/index.html"));
});
