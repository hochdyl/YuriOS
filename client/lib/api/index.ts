export type SystemUpdate =
	"preparing" | "preparationFailed" | "ready" | "startFailed";

export type SystemInfo = {
	version?: string;
	kernel: string;
	disk?: Disk;
};

export type Disk = {
	totalSize: number;
	freeSize: number;
	bootSize: number;
	systemVersions: { name: "current" | "previous" | "next"; size: number }[];
	dataSize: number;
};

export type BluetoothDevice = {
	address: string;
	name: string;
	paired: boolean;
	connected: boolean;
};

export type WifiNetwork = {
	name: string;
	secured: boolean;
	saved: boolean;
	connected: boolean;
};

export type WifiConnectionResult = "connected" | "wrongPassword" | "failed";

export type Api = {
	fitScreen(): Promise<void>;
	watchSystemUpdate(
		listener: (
			systemUpdate: SystemUpdate | null,
			preparationProgress?: number,
		) => void,
	): void;
	watchIpAddress(listener: (ipAddress: string | null) => void): void;
	watchAppInstallProgress(
		appId: string,
		listener: (progress: number) => void,
	): void;
	runCommand(command: string): Promise<boolean>;
	stopCommand(): void;
	openLink(appId: string, link: string): void;
	showWindow(): void;
	hideWindow(): void;
	setWindowOpaque(opaque: boolean): void;
	confirmUiReady(): void;
	getSystemInfo(): Promise<SystemInfo>;
	startBluetoothScan(): void;
	stopBluetoothScan(): void;
	connectBluetoothDevice(address: string): Promise<boolean>;
	startWifiScan(): void;
	stopWifiScan(): void;
	connectWifiNetwork(
		name: string,
		password?: string,
	): Promise<WifiConnectionResult>;
	onBluetoothDevicesChange(
		listener: (devices: BluetoothDevice[] | null) => void,
	): void;
	onWifiNetworksChange(
		listener: (networks: WifiNetwork[] | null) => void,
	): void;
};

declare global {
	interface Window {
		api: Api;
	}
}

if (import.meta.env.DEV) await import("@/client/lib/api/mock");

export const api = window.api;
