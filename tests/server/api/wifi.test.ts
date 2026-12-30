import {
	appendFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
} from "node:fs";
import { setTimeout } from "node:timers/promises";
import { expect } from "@playwright/test";
import type { WifiNetwork } from "@/client/lib/api";
import {
	connectWifiNetwork,
	getWifiNetworks,
	startWifiScan,
	stopWifiScan,
} from "@/server/api/wifi";
import { write } from "@/tests/tools/folder";
import { test } from "@/tests/tools/unit";

test.use({
	programs: {
		gdbus: `
[ "$*" = "monitor --system --dest org.freedesktop.NetworkManager" ] || exit 1
touch says scanning; exec tail -f says`,
		nmcli: `
shift 3
echo "$*" >> calls
case "$*" in
	"--fields=SECURITY,SSID device wifi list --rescan no")
		printf 'WPA2:Home\\nWPA2 WPA3:Neighbor\\n:Library: ground floor\\nWPA2:\\nWPA2:Home\\nWPA2:Holidays\\n' ;;
	"--fields=TYPE,STATE,NAME connection show")
		printf '802-3-ethernet:activated:Wired connection 1\\n802-11-wireless:activated:Home\\n'
		printf '802-11-wireless::Holidays\\n802-11-wireless::Far away\\n' ;;
	*"wifi connect"*) if [ -e fails ]; then cat fails >&2; exit 4; fi ;;
esac`,
	},
});

let folder = "";
test.beforeEach(({ computer }) => {
	folder = computer.folder;
});

const MANAGER = "/org/freedesktop/NetworkManager";
const createSignal = (name: string, values: string) =>
	`${MANAGER}/Devices/4: org.freedesktop.DBus.Properties.PropertiesChanged ('org.freedesktop.NetworkManager.${name}', ${values}, @as [])\n`;

const createCards = () => {
	write(`${folder}/cards/phy0`);
	return `${folder}/cards`;
};

const getCalls = () =>
	readFileSync(`${folder}/calls`, "utf8").trim().split("\n");

test("without Wi-Fi, there is no list", async () => {
	expect(await getWifiNetworks(`${folder}/nothing`)).toBeNull();
	mkdirSync(`${folder}/cards`);
	expect(await getWifiNetworks(`${folder}/cards`)).toBeNull();
	expect(existsSync(`${folder}/calls`)).toBe(false);
});

test("each network is listed once, the strongest first", async () => {
	expect(await getWifiNetworks(createCards())).toEqual([
		{ name: "Home", secured: true, saved: true, connected: true },
		{ name: "Neighbor", secured: true, saved: false, connected: false },
		{
			name: "Library: ground floor",
			secured: false,
			saved: false,
			connected: false,
		},
		{ name: "Holidays", secured: true, saved: true, connected: false },
	]);
});

test("the list is sent again each time it changes", async () => {
	const received: (WifiNetwork[] | null)[] = [];
	const scan = startWifiScan(
		(networks) => received.push(networks),
		createCards(),
	);
	await expect.poll(() => received.length).toBe(1);
	expect(received[0]).toHaveLength(4);
	let sentLists = 1;
	for (const change of [
		createSignal("Device.Wireless", "{'AccessPoints': <[objectpath '/1']>}"),
		createSignal("Device.Wireless", "{'LastScan': <int64 44567>}"),
		`${MANAGER}/Settings: org.freedesktop.DBus.Properties.PropertiesChanged ('org.freedesktop.NetworkManager.Settings', {'Connections': <[]>}, @as [])\n`,
		`${MANAGER}/ActiveConnection/3: org.freedesktop.NetworkManager.Connection.Active.StateChanged (uint32 2, uint32 0)\n`,
	]) {
		appendFileSync(
			`${folder}/says`,
			createSignal("AccessPoint", "{'Strength': <byte 0x46>}"),
		);
		await setTimeout(100);
		expect(received).toHaveLength(sentLists);
		appendFileSync(`${folder}/says`, change);
		await expect.poll(() => received.length, change).toBe(++sentLists);
	}
	const scans = getCalls().filter((call) => call === "device wifi rescan");
	expect(scans).toHaveLength(sentLists);
	stopWifiScan();
	await scan;
});

test("a second scan replaces the first one", async () => {
	const file = `${folder}/scanning`;
	const first = startWifiScan(() => {});
	await expect.poll(() => existsSync(file)).toBe(true);
	rmSync(file);
	const second = startWifiScan(() => {});
	await first;
	await expect.poll(() => existsSync(file)).toBe(true);
	stopWifiScan();
	await second;
});

test("a new network connects with its password", async () => {
	expect(await connectWifiNetwork("Neighbor", "right one")).toBe("connected");
	expect(getCalls()).toEqual([
		"device wifi connect Neighbor password right one",
	]);
});

test("a saved or open network connects without a password", async () => {
	expect(await connectWifiNetwork("Library: ground floor")).toBe("connected");
	expect(getCalls()).toEqual(["device wifi connect Library: ground floor"]);
});

test("a wrong password is forgotten", async () => {
	write(
		`${folder}/fails`,
		"Error: Connection activation failed: Secrets were required, but not provided.",
	);
	expect(await connectWifiNetwork("Holidays")).toBe("wrongPassword");
	expect(getCalls().at(-1)).toBe("connection delete id Holidays");
});

test("a network that is too far stays saved", async () => {
	write(
		`${folder}/fails`,
		"Error: Connection activation failed: The Wi-Fi network could not be found.",
	);
	expect(await connectWifiNetwork("Holidays")).toBe("failed");
	expect(getCalls()).toEqual(["device wifi connect Holidays"]);
});
