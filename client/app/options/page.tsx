import { useEffect, useState } from "react";
import BluetoothPage from "@/client/app/options/bluetooth/page";
import WifiPage from "@/client/app/options/wifi/page";
import { api, type SystemInfo, type SystemUpdate } from "@/client/lib/api";
import { useSystemUpdate } from "@/client/store/machine";
import { openPage } from "@/client/store/page";
import {
	Badge,
	Columns,
	Icon,
	List,
	Pop,
	Spinner,
	SystemInfoCard,
} from "@/client/ui";
import back from "@/client/ui/icons/back.svg";

type Props = { onRestart(): void };

export default function OptionsPage({ onRestart }: Props) {
	const [systemInfo, setSystemInfo] = useState<SystemInfo>();
	const systemUpdate = useSystemUpdate();
	useEffect(() => {
		api.getSystemInfo().then(setSystemInfo);
	}, []);

	const items = [
		{
			id: "bluetooth",
			title: "Bluetooth",
			detail: "Connecter une manette ou un casque",
			icon: <Icon icon={back} rotation={180} />,
			onPress: () => openPage(<BluetoothPage />, "Bluetooth"),
		},
		{
			id: "wifi",
			title: "Wi-Fi",
			detail: "Se connecter à un réseau sans câble",
			icon: <Icon icon={back} rotation={180} />,
			onPress: () => openPage(<WifiPage />, "Wi-Fi"),
		},
		{
			id: "restart",
			title: "Redémarrer",
			...getStatusLabel(systemUpdate),
			onPress: onRestart,
		},
	];
	return (
		<Columns>
			<List items={items} />
			<SystemInfoCard systemInfo={systemInfo} />
		</Columns>
	);
}

function getStatusLabel(systemUpdate?: SystemUpdate) {
	if (systemUpdate === "preparing")
		return { detail: "Nouvelle version en préparation", icon: <Spinner /> };
	if (systemUpdate === "preparationFailed")
		return { detail: "La mise à jour a échoué, redémarrer pour réessayer" };
	if (systemUpdate === "ready")
		return {
			detail: "Une nouvelle version est prête",
			icon: (
				<Pop>
					<Badge value="!" />
				</Pop>
			),
		};
	return { detail: "Redémarrer la box" };
}
