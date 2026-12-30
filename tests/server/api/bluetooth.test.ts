import {
	appendFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
} from "node:fs";
import { setTimeout } from "node:timers/promises";
import { expect } from "@playwright/test";
import type { BluetoothDevice } from "@/client/lib/api";
import {
	connectBluetoothDevice,
	getBluetoothDevices,
	startBluetoothScan,
	stopBluetoothScan,
} from "@/server/api/bluetooth";
import { write } from "@/tests/tools/folder";
import { test } from "@/tests/tools/unit";

test.use({
	programs: {
		bluetoothctl: `
echo "$*" >> calls
[ -z "$*" ] && touch says scanning && head -1 >> calls && exec tail -f says
[ "$*" = "$(cat fails 2> /dev/null)" ] && exit 1
case "$*" in
	devices)
		printf 'Device 00:00:00:00:00:01 Headphones\\nDevice 00:00:00:00:00:03 00-00-00-00-00-03\\n'
		if [ -e gone ]; then [ -e looking ] && mv gone new; else echo "Device 00:00:00:00:00:02 Gamepad"; fi ;;
	"--timeout "*" scan on") touch looking ;;
	"devices Paired") if [ ! -e gone ] && [ ! -e new ]; then echo "Device 00:00:00:00:00:02 Gamepad"; fi ;;
	"devices Connected") if [ ! -e left ]; then echo "Device 00:00:00:00:00:02 Gamepad"; fi ;;
	connect*) if [ -e forgot ]; then echo "Failed to connect: org.bluez.Error.Failed br-connection-key-missing"; exit 1; fi
		if [ -e leaves ]; then (sleep 0.5; touch left) > /dev/null 2>&1 & fi ;;
	remove*) if [ -e stays ]; then mv stays gone; else mv forgot stays || mv leaves stays; fi 2> /dev/null ;;
	*" pair "*) if [ -e stays ] || [ -e gone ]; then exit 1; fi ;;
esac`,
	},
});

let folder = "";
test.beforeEach(({ computer }) => {
	folder = computer.folder;
});

const createAdapters = () => {
	write(`${folder}/adapters/hci0`);
	return `${folder}/adapters`;
};

const getCalls = () =>
	readFileSync(`${folder}/calls`, "utf8").trim().split("\n");

test("without an adapter, there is no Bluetooth", async () => {
	expect(await getBluetoothDevices(`${folder}/nothing`)).toBeNull();
	mkdirSync(`${folder}/adapters`);
	expect(await getBluetoothDevices(`${folder}/adapters`)).toBeNull();
	expect(existsSync(`${folder}/calls`)).toBe(false);
});

test("only the devices with a name are listed", async () => {
	expect(await getBluetoothDevices(createAdapters())).toEqual([
		{
			address: "00:00:00:00:00:01",
			name: "Headphones",
			paired: false,
			connected: false,
		},
		{
			address: "00:00:00:00:00:02",
			name: "Gamepad",
			paired: true,
			connected: true,
		},
	]);
});

test("a new device is paired, then connected", async () => {
	expect(await connectBluetoothDevice("00:00:00:00:00:01")).toBe(true);
	expect(getCalls()).toEqual([
		"devices Paired",
		"--agent NoInputNoOutput pair 00:00:00:00:00:01",
		"trust 00:00:00:00:00:01",
		"connect 00:00:00:00:00:01",
	]);
});

test("a paired device only connects", async () => {
	expect(await connectBluetoothDevice("00:00:00:00:00:02")).toBe(true);
	expect(getCalls()).toEqual([
		"devices Paired",
		"trust 00:00:00:00:00:02",
		"connect 00:00:00:00:00:02",
		"devices Connected",
	]);
});

for (const failure of ["forgot", "leaves"])
	test(`a device that ${failure} the machine is paired again`, async () => {
		write(`${folder}/${failure}`);
		expect(await connectBluetoothDevice("00:00:00:00:00:02")).toBe(true);
		expect(getCalls().filter((call) => !/^devices|scan/.test(call))).toEqual([
			"trust 00:00:00:00:00:02",
			"connect 00:00:00:00:00:02",
			"remove 00:00:00:00:00:02",
			"remove 00:00:00:00:00:02",
			"--agent NoInputNoOutput pair 00:00:00:00:00:02",
			"trust 00:00:00:00:00:02",
			"connect 00:00:00:00:00:02",
		]);
	});

test("a device stays in the list while it is paired again", async () => {
	const adapters = createAdapters();
	write(`${folder}/forgot`);
	const connection = connectBluetoothDevice("00:00:00:00:00:02");
	await expect.poll(() => existsSync(`${folder}/gone`)).toBe(true);
	expect(await getBluetoothDevices(adapters)).toContainEqual({
		address: "00:00:00:00:00:02",
		name: "Gamepad",
		paired: false,
		connected: true,
	});
	expect(await connection).toBe(true);
});

test("a device that could not be paired again leaves the list with its signal", async () => {
	write(`${folder}/forgot`);
	write(`${folder}/fails`, "--agent NoInputNoOutput pair 00:00:00:00:00:02");
	expect(await connectBluetoothDevice("00:00:00:00:00:02")).toBe(false);
	write(`${folder}/gone`);
	expect(await getBluetoothDevices(createAdapters())).toHaveLength(1);
});

test("a device that does not pair is not connected", async () => {
	write(`${folder}/fails`, "--agent NoInputNoOutput pair 00:00:00:00:00:01");
	expect(await connectBluetoothDevice("00:00:00:00:00:01")).toBe(false);
	expect(getCalls()).toHaveLength(2);
});

test("a device that does not connect stays paired", async () => {
	write(`${folder}/fails`, "connect 00:00:00:00:00:02");
	expect(await connectBluetoothDevice("00:00:00:00:00:02")).toBe(false);
	expect(getCalls().at(-1)).toBe("connect 00:00:00:00:00:02");
});

const createLine = (kind: string, words: string) =>
	`[\u001b[0;93m${kind}\u001b[0m] ${words}\n`;
const GAMEPAD = "Device 00:00:00:00:00:02";

test("the list is sent again each time it changes", async () => {
	const received: (BluetoothDevice[] | null)[] = [];
	const scan = startBluetoothScan(
		(devices) => received.push(devices),
		createAdapters(),
	);
	await expect.poll(() => received.length).toBe(1);
	expect(received[0]).toHaveLength(2);
	const nothing = createLine("CHG", `${GAMEPAD} RSSI: 0xffffffc4 (-60)`);
	let sentLists = 1;
	for (const change of [
		createLine("NEW", `${GAMEPAD} Gamepad`),
		createLine("DEL", `${GAMEPAD} Gamepad`),
		createLine("CHG", `${GAMEPAD} Alias: Gamepad`),
		createLine("CHG", `${GAMEPAD} Paired: yes`),
		createLine("CHG", `${GAMEPAD} Connected: yes`),
		createLine("NEW", "Controller 00:00:00:00:00:09 yurios [default]"),
	]) {
		appendFileSync(`${folder}/says`, nothing);
		await setTimeout(100);
		expect(received).toHaveLength(sentLists);
		appendFileSync(`${folder}/says`, change);
		await expect.poll(() => received.length, change).toBe(++sentLists);
	}
	stopBluetoothScan();
	await scan;
});

test("a second scan replaces the first one", async () => {
	const file = `${folder}/scanning`;
	const first = startBluetoothScan(() => {});
	await expect.poll(() => existsSync(file) && getCalls()).toContain("scan on");
	rmSync(file);
	const second = startBluetoothScan(() => {});
	await first;
	await expect.poll(() => existsSync(file)).toBe(true);
	stopBluetoothScan();
	await second;
});
