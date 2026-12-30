import { useEffect } from "react";
import { api, type BluetoothDevice } from "@/client/lib/api";
import {
	connectBluetoothDevice,
	useMachineStore,
} from "@/client/store/machine";
import { openPopup } from "@/client/store/popup";
import { Columns, Icon, List, Spinner, WirelessScan } from "@/client/ui";
import bluetooth from "@/client/ui/icons/bluetooth.svg";
import bluetoothOff from "@/client/ui/icons/bluetooth-off.svg";
import check from "@/client/ui/icons/check.svg";

export default function BluetoothPage() {
	const { hasBluetooth, bluetoothDevices, connectingBluetoothDevice } =
		useMachineStore();

	useEffect(() => {
		api.startBluetoothScan();
		return () => api.stopBluetoothScan();
	}, []);

	async function connect(device: BluetoothDevice) {
		if (connectingBluetoothDevice || device.connected) return;
		const connectionSucceeded = await connectBluetoothDevice(device);
		if (connectionSucceeded) return;
		openPopup({
			icon: bluetooth,
			title: `${device.name} n'a pas pu se connecter`,
			detail: "Vérifier que l'appareil est allumé et à proximité",
		});
	}

	const items = sortDevices(bluetoothDevices).map((device) => ({
		id: device.address,
		title: device.name,
		...getStatusLabel(
			device,
			device.address === connectingBluetoothDevice?.address,
		),
		onPress: () => connect(device),
	}));
	return (
		<Columns>
			<List
				items={items}
				emptyText={
					hasBluetooth ? "Aucun appareil trouvé" : "Bluetooth indisponible"
				}
			/>
			<WirelessScan
				icon={bluetooth}
				unavailableIcon={bluetoothOff}
				isAvailable={hasBluetooth}
			/>
		</Columns>
	);
}

function sortDevices(devices: BluetoothDevice[]): BluetoothDevice[] {
	return devices.toSorted(
		(a, b) =>
			Number(b.connected) - Number(a.connected) ||
			Number(b.paired) - Number(a.paired) ||
			a.name.localeCompare(b.name),
	);
}

function getStatusLabel(device: BluetoothDevice, connecting: boolean) {
	if (connecting) return { detail: "Connexion…", icon: <Spinner /> };
	if (device.connected)
		return { detail: "Connecté", icon: <Icon icon={check} /> };
	return { detail: device.paired ? "Associé" : "Nouveau" };
}
