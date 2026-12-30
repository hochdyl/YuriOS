import { useEffect } from "react";
import WifiPasswordPage from "@/client/app/options/wifi/password/page";
import { api, type WifiNetwork } from "@/client/lib/api";
import { connectWifiNetwork, useMachineStore } from "@/client/store/machine";
import { openPage } from "@/client/store/page";
import { openPopup } from "@/client/store/popup";
import { Columns, Icon, List, Spinner, WirelessScan } from "@/client/ui";
import check from "@/client/ui/icons/check.svg";
import wifi from "@/client/ui/icons/wifi.svg";
import wifiOff from "@/client/ui/icons/wifi-off.svg";

export default function WifiPage() {
	const { hasWifi, wifiNetworks, connectingWifiNetwork } = useMachineStore();

	useEffect(() => {
		api.startWifiScan();
		return () => api.stopWifiScan();
	}, []);

	async function connect(network: WifiNetwork, password?: string) {
		const { name, secured, saved, connected } = network;
		if (connectingWifiNetwork || connected) return;
		if (secured && !saved && password === undefined) {
			openPage(
				<WifiPasswordPage
					onSubmit={(password) => connect(network, password)}
				/>,
				name,
			);
			return;
		}
		const connectionResult = await connectWifiNetwork(network, password);
		if (connectionResult === "connected") return;
		openPopup({
			icon: wifi,
			title: `La box n'a pas pu se connecter à ${name}`,
			detail:
				connectionResult === "wrongPassword"
					? "Vérifier le mot de passe"
					: "Vérifier que le réseau est allumé et à proximité",
		});
	}

	const items = sortNetworks(wifiNetworks).map((network) => ({
		id: network.name,
		title: network.name,
		...getStatusLabel(network, network.name === connectingWifiNetwork?.name),
		onPress: () => connect(network),
	}));
	return (
		<Columns>
			<List
				items={items}
				emptyText={hasWifi ? "Aucun réseau trouvé" : "Wi-Fi indisponible"}
			/>
			<WirelessScan
				icon={wifi}
				unavailableIcon={wifiOff}
				isAvailable={hasWifi}
			/>
		</Columns>
	);
}

function sortNetworks(networks: WifiNetwork[]): WifiNetwork[] {
	return networks.toSorted(
		(a, b) =>
			Number(b.connected) - Number(a.connected) ||
			Number(b.saved) - Number(a.saved),
	);
}

function getStatusLabel(network: WifiNetwork, connecting: boolean) {
	if (connecting) return { detail: "Connexion…", icon: <Spinner /> };
	if (network.connected)
		return { detail: "Connecté", icon: <Icon icon={check} /> };
	if (network.saved) return { detail: "Enregistré" };
	return { detail: network.secured ? "Nouveau" : "Nouveau, sans mot de passe" };
}
