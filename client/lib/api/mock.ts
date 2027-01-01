import type {
	BluetoothDevice,
	Disk,
	SystemUpdate,
	WifiNetwork,
} from "@/client/lib/api";

export type Machine = {
	screenFitDuration?: number;
	systemUpdate: SystemUpdate | null;
	preparationProgress?: number;
	ipAddress: string | null;
	installProgress: Record<string, number>;
	commands: string[];
	commandDuration: number;
	commandSucceeds: boolean;
	links: { appId: string; link: string }[];
	windowVisible: boolean;
	windowOpaque: boolean;
	confirmUiReadyCalls: number;
	bluetoothDevices: BluetoothDevice[] | null;
	bluetoothConnectionDuration: number;
	bluetoothConnectionSucceeds: boolean;
	scanningBluetooth?: boolean;
	wifiNetworks: WifiNetwork[] | null;
	wifiPassword: string;
	wifiConnectionDuration: number;
	wifiConnectionSucceeds: boolean;
	scanningWifi?: boolean;
	serverDelay?: number;
	disk?: Disk;
};

declare global {
	interface Window {
		machine: Machine;
		updateMachine(change: Partial<Machine>): void;
	}
}

const DEFAULT_MACHINE: Machine = {
	systemUpdate: null,
	ipAddress: "192.168.1.20",
	installProgress: {},
	commands: [],
	commandDuration: 1500,
	commandSucceeds: true,
	links: [],
	windowVisible: true,
	windowOpaque: true,
	confirmUiReadyCalls: 0,
	bluetoothDevices: [
		{
			address: "E4:17:D8:00:00:01",
			name: "8BitDo Ultimate",
			paired: true,
			connected: true,
		},
		{
			address: "E4:17:D8:00:00:02",
			name: "Headphones",
			paired: false,
			connected: false,
		},
	],
	bluetoothConnectionDuration: 2000,
	bluetoothConnectionSucceeds: true,
	wifiNetworks: [
		{ name: "Home", secured: true, saved: false, connected: false },
		{ name: "Neighbor", secured: true, saved: false, connected: false },
		{ name: "Library", secured: false, saved: false, connected: false },
	],
	wifiPassword: "password",
	wifiConnectionDuration: 2000,
	wifiConnectionSucceeds: true,
	disk: {
		totalSize: 500e9,
		freeSize: 401e9,
		bootSize: 1e9,
		systemVersions: [
			{ name: "current", size: 5e9 },
			{ name: "previous", size: 5e9 },
		],
		dataSize: 88e9,
	},
};
const machine = { ...DEFAULT_MACHINE, ...window.machine };
window.machine = machine;

const listeners: (() => void)[] = [];

function watch(listener: () => void): void {
	listeners.push(listener);
	listener();
}

function notifyClient(): void {
	for (const listener of listeners) listener();
}

window.updateMachine = (change) => {
	Object.assign(machine, change);
	notifyClient();
};

function simulateDelay(milliseconds?: number) {
	return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

let closeRunningApp: (() => void) | undefined;

document.documentElement.style.background = "black";

window.api = {
	fitScreen: () => simulateDelay(machine.screenFitDuration),
	watchSystemUpdate: (listener) =>
		watch(() => listener(machine.systemUpdate, machine.preparationProgress)),
	watchIpAddress: (listener) => watch(() => listener(machine.ipAddress)),
	watchAppInstallProgress: async (appId, listener) => {
		await simulateDelay(machine.serverDelay);
		watch(() => listener(machine.installProgress[appId]));
	},
	runCommand: async (command) => {
		machine.commands.push(command);
		await new Promise<void>((resolve) => {
			closeRunningApp = resolve;
			setTimeout(resolve, machine.commandDuration);
		});
		return machine.commandSucceeds;
	},
	stopCommand: () => closeRunningApp?.(),
	openLink: (appId, link) => {
		machine.links.push({ appId, link });
	},
	showWindow: () => {
		machine.windowVisible = true;
	},
	hideWindow: () => {
		machine.windowVisible = false;
	},
	setWindowOpaque: (opaque) => {
		machine.windowOpaque = opaque;
	},
	confirmUiReady: () => {
		machine.confirmUiReadyCalls++;
	},
	getSystemInfo: async () => ({
		version: "2026.12.23.1",
		kernel: "6.18.1-arch1-1",
		disk: machine.disk,
	}),
	startBluetoothScan: async () => {
		machine.scanningBluetooth = true;
		await simulateDelay(machine.serverDelay);
		notifyClient();
	},
	stopBluetoothScan: () => {
		machine.scanningBluetooth = false;
	},
	connectBluetoothDevice: async (address) => {
		await simulateDelay(machine.bluetoothConnectionDuration);
		if (!machine.bluetoothConnectionSucceeds) return false;
		for (const device of machine.bluetoothDevices ?? [])
			device.connected ||= device.address === address;
		notifyClient();
		return true;
	},
	startWifiScan: async () => {
		machine.scanningWifi = true;
		await simulateDelay(machine.serverDelay);
		notifyClient();
	},
	stopWifiScan: () => {
		machine.scanningWifi = false;
	},
	connectWifiNetwork: async (name, password) => {
		await simulateDelay(machine.wifiConnectionDuration);
		if (password !== undefined && password !== machine.wifiPassword)
			return "wrongPassword";
		if (!machine.wifiConnectionSucceeds) return "failed";
		for (const network of machine.wifiNetworks ?? []) {
			network.connected = network.name === name;
			network.saved ||= network.connected;
		}
		notifyClient();
		return "connected";
	},
	onBluetoothDevicesChange: (listener) => {
		listeners.push(() => {
			if (machine.scanningBluetooth)
				listener(structuredClone(machine.bluetoothDevices));
		});
	},
	onWifiNetworksChange: (listener) => {
		listeners.push(() => {
			if (machine.scanningWifi) listener(structuredClone(machine.wifiNetworks));
		});
	},
};
