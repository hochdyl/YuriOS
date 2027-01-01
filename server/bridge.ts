import { contextBridge, ipcRenderer } from "electron";
import type { Api } from "@/client/lib/api";

function askServer(name: keyof Api, ...params: unknown[]) {
	return ipcRenderer.invoke(name, ...params);
}

function listenToServer<Values extends unknown[]>(
	channel: string,
	listener: (...values: Values) => void,
): void {
	ipcRenderer.on(channel, (_event, ...values: Values) => listener(...values));
}

const api: Api = {
	fitScreen: () => askServer("fitScreen"),
	watchSystemUpdate: (listener) => {
		listenToServer("systemUpdate", listener);
		askServer("watchSystemUpdate");
	},
	watchIpAddress: (listener) => {
		listenToServer("ipAddress", listener);
		askServer("watchIpAddress");
	},
	watchAppInstallProgress: (appId, listener) => {
		listenToServer(appId, listener);
		askServer("watchAppInstallProgress", appId);
	},
	runCommand: (command) => askServer("runCommand", command),
	stopCommand: () => askServer("stopCommand"),
	openLink: (appId, link) => askServer("openLink", appId, link),
	showWindow: () => askServer("showWindow"),
	hideWindow: () => askServer("hideWindow"),
	setWindowOpaque: (opaque) => askServer("setWindowOpaque", opaque),
	confirmUiReady: () => askServer("confirmUiReady"),
	getSystemInfo: () => askServer("getSystemInfo"),
	startBluetoothScan: () => askServer("startBluetoothScan"),
	stopBluetoothScan: () => askServer("stopBluetoothScan"),
	connectBluetoothDevice: (address) =>
		askServer("connectBluetoothDevice", address),
	startWifiScan: () => askServer("startWifiScan"),
	stopWifiScan: () => askServer("stopWifiScan"),
	connectWifiNetwork: (name, password) =>
		askServer("connectWifiNetwork", name, password),
	onBluetoothDevicesChange: (listener) =>
		listenToServer("bluetoothDevices", listener),
	onWifiNetworksChange: (listener) => listenToServer("wifiNetworks", listener),
};

contextBridge.exposeInMainWorld("api", api);
