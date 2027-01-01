import { create } from "zustand";
import {
	api,
	type BluetoothDevice,
	type SystemUpdate,
	type WifiConnectionResult,
	type WifiNetwork,
} from "@/client/lib/api";

const OFFLINE_ICON_DELAY = 3000;
let offlineIconTimer: ReturnType<typeof setTimeout>;

type State = {
	systemUpdate?: SystemUpdate | null;
	preparationProgress?: number;
	ipAddress?: string | null;
	offline?: boolean;
	hasBluetooth: boolean;
	bluetoothDevices: BluetoothDevice[];
	connectingBluetoothDevice?: BluetoothDevice;
	hasWifi: boolean;
	wifiNetworks: WifiNetwork[];
	connectingWifiNetwork?: WifiNetwork;
};

export const useMachineStore = create<State>()(() => ({
	hasBluetooth: true,
	bluetoothDevices: [],
	hasWifi: true,
	wifiNetworks: [],
}));

export function listenToMachine(): void {
	api.watchSystemUpdate((systemUpdate, preparationProgress) =>
		useMachineStore.setState({ systemUpdate, preparationProgress }),
	);
	api.watchIpAddress(setIpAddress);
	api.onBluetoothDevicesChange(setBluetoothDevices);
	api.onWifiNetworksChange(setWifiNetworks);
}

function setIpAddress(ipAddress: string | null): void {
	useMachineStore.setState({ ipAddress });
	clearTimeout(offlineIconTimer);
	offlineIconTimer = setTimeout(
		() => useMachineStore.setState({ offline: !ipAddress }),
		ipAddress ? 0 : OFFLINE_ICON_DELAY,
	);
}

function setBluetoothDevices(devices: BluetoothDevice[] | null): void {
	useMachineStore.setState({
		hasBluetooth: devices !== null,
		bluetoothDevices: devices ?? [],
	});
}

function setWifiNetworks(networks: WifiNetwork[] | null): void {
	useMachineStore.setState({
		hasWifi: networks !== null,
		wifiNetworks: networks ?? [],
	});
}

export async function connectBluetoothDevice(
	device: BluetoothDevice,
): Promise<boolean> {
	useMachineStore.setState({ connectingBluetoothDevice: device });
	const connectionSucceeded = await api.connectBluetoothDevice(device.address);
	useMachineStore.setState({ connectingBluetoothDevice: undefined });
	return connectionSucceeded;
}

export async function connectWifiNetwork(
	network: WifiNetwork,
	password?: string,
): Promise<WifiConnectionResult> {
	useMachineStore.setState({ connectingWifiNetwork: network });
	const connectionResult = await api.connectWifiNetwork(network.name, password);
	useMachineStore.setState({ connectingWifiNetwork: undefined });
	return connectionResult;
}

export function useSystemUpdate(): SystemUpdate | null | undefined {
	return useMachineStore(({ systemUpdate, offline }) => {
		const preparationUnfinished =
			systemUpdate === "preparing" || systemUpdate === "preparationFailed";
		return offline && preparationUnfinished ? null : systemUpdate;
	});
}
