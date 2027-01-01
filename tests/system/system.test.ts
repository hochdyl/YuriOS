import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
} from "node:fs";
import { beforeEach, test } from "node:test";
import { PROJECT, write, writeProgram } from "../tools/folder.ts";
import {
	boot,
	INSTALLER_OPTIONS,
	machine,
	onAMachine,
	SYSTEM,
	YURIOS_OPTIONS,
} from "./machine.ts";

const UNITS = `${SYSTEM}/mkosi.extra/usr/lib/systemd/system`;
const SERVICES = readdirSync(UNITS).filter((name) => name.endsWith(".service"));
const UI_READY = "touch $RUNTIME_DIRECTORY/ui-ready";
const CRASHING_SESSION = `${UI_READY} && until test -e $RUNTIME_DIRECTORY/crash; do sleep 0.1; done; sleep 0.5`;
const RESTARTED = 133;

onAMachine();
beforeEach(() => {
	writeFakeProgram("nm-online", "exit 0");
	writeFakeProgram("curl", "exit 0");
});

test("the services have no mistake", () => {
	const verify = spawnSync(
		"systemd-analyze",
		["verify", `--root=${machine.root}`, ...SERVICES],
		{ encoding: "utf8" },
	);
	assert.equal(verify.stdout + verify.stderr, "");
	assert.equal(verify.status, 0);
});

test("YuriOS is allowed to save a Wi-Fi network", () => {
	execFileSync("systemd-sysusers", [`--root=${machine.root}`]);
	const groups = readFileSync(`${machine.root}/etc/group`, "utf8");
	assert.match(groups, /^wheel:.*:yurios$/m);
});

test("the services start with the machine", () => {
	const output = systemctl("preset", ...SERVICES);
	const warnings = output.filter((line) => !line.startsWith("Created symlink"));
	assert.deepEqual(warnings, []);
	const enabled = systemctl(
		"is-enabled",
		"yurios-check.service",
		"yurios-flatpak.service",
		"yurios-update.service",
		"cage@tty1.service",
	);
	assert.deepEqual(enabled, Array(4).fill("enabled"));
});

test("the disk is cleaned every week", () => {
	systemctl("preset-all");
	assert.deepEqual(systemctl("is-enabled", "fstrim.timer"), ["enabled"]);
});

test("ssh starts with the machine", () => {
	systemctl("preset-all");
	assert.deepEqual(systemctl("is-enabled", "sshd.service"), ["enabled"]);
});

test("the services that get in the way are disabled", () => {
	systemctl("preset-all");
	const enabled = systemctl(
		"is-enabled",
		"systemd-boot-update.service",
		"systemd-networkd-wait-online.service",
	);
	assert.deepEqual(enabled, ["disabled", "disabled"]);
});

test("a broken TPM chip does not restart the machine", () => {
	const chip = "systemd.tpm2_measured_os=yes";
	const isUsed = (options: string) =>
		spawnSync(
			"systemd-analyze",
			["condition", "ConditionSecurity=measured-os"],
			{ env: { ...process.env, SYSTEMD_PROC_CMDLINE: options } },
		).status === 0;
	assert.ok(isUsed(chip));
	assert.ok(!isUsed(`${chip} ${YURIOS_OPTIONS}`));
});

test("the login rules come from the current version", () => {
	write(`${machine.root}/etc/pam.d/sshd`, "of this version");
	cpSync(`${SYSTEM}/mkosi.postinst.chroot`, `${machine.root}/postinst`);
	execFileSync("chroot", [machine.root, "/postinst"]);
	const options = ["--boot", "--create", "--prefix=/etc/pam.d"];
	execFileSync("systemd-tmpfiles", [`--root=${machine.root}`, ...options]);
	assert.equal(existsSync(`${machine.root}/etc/pam.d`), false);
	const sshd = readFileSync(`${machine.root}/usr/lib/pam.d/sshd`, "utf8");
	assert.equal(sshd, "of this version");
});

test("Bluetooth leaves the gamepad at the speed it asks for", () => {
	writeUnit(
		"bluetooth.service",
		"[Service]\nExecStart=/usr/lib/bluetooth/bluetoothd\n[Install]\nWantedBy=basic.target\n",
	);
	writeProgram(
		`${machine.root}/usr/lib/bluetooth/bluetoothd`,
		'echo "$@" > /bluetooth',
	);
	assert.equal(startMachine(`${UI_READY} && sleep infinity`), "kept");
	const options = readFileSync(`${machine.root}/bluetooth`, "utf8");
	assert.equal(options, "--noplugin=gap\n");
});

test("a new version is kept when YuriOS works", () => {
	const session = `test "$IMAGE_VERSION" = 2026.12.23.1 && ${getServerCommand("confirmUiReady()")}`;
	assert.equal(startMachine(`${session} && sleep infinity`), "kept");
	assert.equal(existsSync(`${machine.root}/etc/systemd/system`), false);
});

test("a new version is kept while the apps are being installed", () => {
	writeUnit(
		"yurios-flatpak.service.d/test.conf",
		"[Service]\nExecStart=\nExecStart=sleep infinity\n",
	);
	assert.equal(startMachine(`${UI_READY} && sleep infinity`), "kept");
});

test("the keyboard is in French", () => {
	const session = 'test "$XKB_DEFAULT_LAYOUT" = fr';
	assert.equal(
		startMachine(`${session} && ${UI_READY} && sleep infinity`),
		"kept",
	);
});

test("YuriOS shows on a single screen when there are several", () => {
	writeUnit(
		"cage@.service.d/screens.conf",
		"[Service]\nEnvironment=WLR_HEADLESS_OUTPUTS=2\n",
	);
	const session = `wlr-randr --json > ~/screens && ${UI_READY}`;
	assert.equal(startMachine(`${session} && sleep infinity`), "kept");
	const screens: { enabled: boolean }[] = JSON.parse(
		readFileSync(`${machine.root}/home/yurios/screens`, "utf8"),
	);
	assert.deepEqual(
		screens.map((screen) => screen.enabled),
		[true, false],
	);
});

test("only a service that fails is written on the screen while the machine starts", () => {
	const { stdout } = boot(`${YURIOS_OPTIONS} systemd.run=/bin/false`);
	assert.match(stdout, /FAILED.*Kernel Command Line/);
	assert.doesNotMatch(stdout, / OK /);
});

test("Stremio knows the gamepad, with its receiver and in Bluetooth", () => {
	const home = `${machine.root}/home/yurios`;
	const files = `${SYSTEM}/mkosi.extra/usr/share/user-tmpfiles.d/yurios.conf`;
	execFileSync("systemd-tmpfiles", ["--user", "--create", files], {
		env: { ...process.env, HOME: home },
	});
	const tile = readFileSync(`${PROJECT}/client/app/stremio/tile.tsx`, "utf8");
	const app = /appId = "(.*)"/.exec(tile)?.[1];
	const list = `${home}/.var/app/${app}/config/libmanette/gamecontrollerdb`;
	const gamepads = readFileSync(list, "utf8").trim().split("\n");
	const known = gamepads.map((line) => /^(..)0{6}c82d0000(....)/.exec(line));
	assert.deepEqual(
		known.map((id) => id?.slice(1)),
		[
			["03", "0b31"],
			["05", "1260"],
		],
	);
});

test("the apps wait until Flathub answers", () => {
	writeFakeProgram("curl", "sleep 0.2; test -e /run/yurios/flathub");
	writeFakeProgram(
		"flatpak",
		'test ! -e /run/yurios/flathub || echo "$1" >> /installed',
	);
	writeUnit(
		"yurios-flatpak.service.d/test.conf",
		"[Unit]\nStartLimitIntervalSec=0\n[Service]\nRestartSec=0\n",
	);
	writeUnit(
		"kept.service.d/test.conf",
		"[Service]\nExecStartPre=sh -c 'until grep update /installed; do sleep 0.1; done'\n",
	);
	const session = `sleep 1 && touch $RUNTIME_DIRECTORY/flathub && ${UI_READY} && sleep infinity`;
	assert.equal(startMachine(session), "kept");
	assert.equal(
		readFileSync(`${machine.root}/installed`, "utf8"),
		"preinstall\nupdate\n",
	);
});

test("the machine starts without waiting for a stuck D-Bus", () => {
	write(`${machine.root}/etc/initrd-release`);
	writeFakeProgram("dbus-broker-launch", "trap '' TERM && exec sleep infinity");
	writeUnit(
		"caller.service",
		"[Unit]\nDefaultDependencies=no\nWants=dbus.socket\nAfter=dbus.socket\nBefore=initrd-cleanup.service\n[Service]\nType=oneshot\nExecStart=-timeout 1 busctl list\n",
	);
	writeUnit(
		"initrd-switch-root.service.d/test.conf",
		"[Service]\nExecStart=\nExecStart=systemctl poweroff --force\n",
	);
	const { status } = boot(
		`${INSTALLER_OPTIONS} rd.systemd.wants=caller.service`,
	);
	assert.equal(status, 0);
});

test("the machine restarts when YuriOS does not start", () => {
	assert.equal(startMachine("exit 1"), "restarted");
});

test("the machine restarts when nothing starts YuriOS", () => {
	write(
		`${machine.root}/usr/lib/systemd/system-preset/00-test.preset`,
		"disable cage@.service\n",
	);
	assert.equal(startMachine(UI_READY), "restarted");
});

test("the machine restarts when YuriOS is never ready", () => {
	assert.equal(startMachine("sleep infinity"), "restarted");
});

test("the machine restarts when YuriOS crashes", () => {
	writeFakeProgram("nm-online", "touch /run/yurios/crash");
	assert.equal(startMachine(CRASHING_SESSION), "restarted");
});

test("the machine restarts when YuriOS crashes just before the end of the check", () => {
	writeFakeProgram("nm-online", "touch /run/yurios/crash");
	writeUnit("cage@.service.d/wait.conf", "[Service]\nRestartSec=10\n");
	assert.equal(startMachine(CRASHING_SESSION), "restarted");
});

test("the machine restarts when YuriOS crashes but not its app", () => {
	const session = `${UI_READY} && sleep infinity & sleep 0.5 && exit 1`;
	assert.equal(startMachine(session), "restarted");
});

test("YuriOS starts again when it crashes after the check", () => {
	writeUnit(
		"kept.service.d/test.conf",
		"[Service]\nExecStartPre=sh -c 'mv /run/yurios/ui-ready /run/yurios/crash; until test -e /run/yurios/ui-ready; do sleep 0.1; done'\n",
	);
	assert.equal(startMachine(CRASHING_SESSION), "kept");
});

test("the machine restarts when there is no network", () => {
	writeFakeProgram("nm-online", "exit 1");
	assert.equal(startMachine(`${UI_READY} && sleep infinity`), "restarted");
});

test("the machine restarts when a disk is missing", () => {
	writeUnit("missing.mount", "[Mount]\nWhat=/nowhere\nWhere=/missing\n");
	writeUnit("local-fs.target.d/test.conf", "[Unit]\nRequires=missing.mount\n");
	assert.equal(startMachine(UI_READY), "restarted");
});

test("the machine restarts when another service blocks YuriOS", () => {
	writeUnit(
		"endless.service",
		"[Unit]\nBefore=cage@tty1.service\n[Service]\nType=oneshot\nExecStart=sleep infinity\n",
	);
	writeUnit("graphical.target.d/test.conf", "[Unit]\nWants=endless.service\n");
	assert.equal(startMachine(UI_READY), "restarted");
});

test("an update waits for the network", () => {
	writeFakeProgram(
		"nm-online",
		'[ "$2" = --timeout=120 ] || until test -e /run/yurios/network; do sleep 0.1; done',
	);
	writeUnit(
		"yurios-update.service.d/test.conf",
		"[Service]\nExecStart=\nExecStart=sh -c 'echo >> /tries; test -e /run/yurios/network'\nRestartSec=0\n",
	);
	writeUnit(
		"kept.service.d/test.conf",
		"[Service]\nExecStartPre=sh -c 'until test -e /tries; do sleep 0.1; done'\nExecStartPre=sleep 0.5\n",
	);
	const session = `${UI_READY} && sleep 3 && touch $RUNTIME_DIRECTORY/network && sleep infinity`;
	assert.equal(startMachine(session), "kept");
	assert.equal(readFileSync(`${machine.root}/tries`, "utf8"), "\n");
});

test("an update waits until the version in use is kept", () => {
	writeUnit(
		"yurios-update.service.d/test.conf",
		"[Service]\nExecStart=\nExecStart=touch /tries\n",
	);
	assert.equal(startMachine("sleep infinity"), "restarted");
	assert.equal(existsSync(`${machine.root}/tries`), false);
});

test("an update is tried three times, then fails", () => {
	writeUnit(
		"yurios-update.service.d/test.conf",
		"[Service]\nExecStart=\nExecStart=sh -c 'systemd-notify --status=Updating; echo >> /tries; sleep 0.5; exit 1'\nRestartSec=0\n",
	);
	write(
		`${machine.root}/usr/lib/systemd/system.conf.d/test.conf`,
		"[Manager]\nDefaultStartLimitIntervalSec=1ms\n",
	);
	writeUnit(
		"kept.service.d/test.conf",
		"[Service]\nExecStartPre=sh -c 'until grep Failed /home/yurios/output; do sleep 0.1; done'\n",
	);
	const session = `${UI_READY} && ${getServerCommand("watchSystemUpdate((state) => console.log(state))")} > ~/output`;
	assert.equal(startMachine(session), "kept");
	assert.equal(readFileSync(`${machine.root}/tries`, "utf8"), "\n\n\n");
	const output = readFileSync(`${machine.root}/home/yurios/output`, "utf8");
	assert.match(output, /preparing\n(.*\n)*preparationFailed\n/);
});

test("YuriOS knows if the next version is ready or did not start", () => {
	const files = "Type=regular-file\nMatchPattern=yurios_@v+@l yurios_@v\n";
	rmSync(`${machine.root}/usr/lib/sysupdate.d`, { recursive: true });
	write(
		`${machine.root}/usr/lib/sysupdate.d/test.transfer`,
		`[Source]\nPath=/nowhere\n${files}[Target]\nPath=/versions\n${files}`,
	);
	write(`${machine.root}/versions/yurios_2026.12.23.1`);
	write(`${machine.root}/versions/yurios_2026.12.23.2+2`);
	const listener = "(state) => { console.log(state); process.exit(); }";
	writeFakeProgram(
		"ask",
		`IMAGE_VERSION=2026.12.23.1 ${getServerCommand(`watchSystemUpdate(${listener})`)} >> /output 2>&1`,
	);
	writeUnit(
		"kept.service.d/test.conf",
		"[Service]\nExecStartPre=ask\nExecStartPre=mv /versions/yurios_2026.12.23.2+2 /versions/yurios_2026.12.23.2+0\nExecStartPre=ask\n",
	);
	assert.equal(startMachine(`${UI_READY} && sleep infinity`), "kept");
	assert.equal(
		readFileSync(`${machine.root}/output`, "utf8"),
		"ready\nstartFailed\n",
	);
});

function systemctl(...params: string[]): string[] {
	const { stdout, stderr } = spawnSync(
		"systemctl",
		[`--root=${machine.root}`, ...params],
		{
			encoding: "utf8",
		},
	);
	return (stdout + stderr).split("\n").filter(Boolean);
}

function writeUnit(name: string, text: string): void {
	write(`${machine.root}/usr/lib/systemd/system/${name}`, text);
}

function getServerCommand(call: string): string {
	return `node --eval 'import("/usr/lib/yurios/server/api/update.ts").then((update) => update.${call})'`;
}

function writeFakeProgram(name: string, script: string): void {
	writeProgram(`${machine.root}/usr/bin/${name}`, script);
}

function startMachine(electron: string): string {
	writeFakeProgram("electron", electron);
	cpSync(`${PROJECT}/server`, `${machine.root}/usr/lib/yurios/server`, {
		recursive: true,
	});
	writeUnit(
		"cage@.service.d/test.conf",
		"[Service]\nStandardInput=null\nTTYPath=\nEnvironment=WLR_RENDERER=pixman\nRestartSec=0\n",
	);
	const cage = readFileSync(`${UNITS}/cage@.service`, "utf8");
	writeUnit("cage@.service", cage.replace(",drm,libinput", ""));
	const check = readFileSync(`${UNITS}/yurios-check.service`, "utf8");
	writeUnit(
		"yurios-check.service",
		check
			.replace("timeout 90", "timeout 3")
			.replace("sleep 30", "sleep 1")
			.replace("5min", "6"),
	);
	writeUnit(
		"kept.service",
		"[Unit]\nRequires=boot-complete.target\nAfter=boot-complete.target\n[Service]\nExecStart=systemctl poweroff\n",
	);
	write(
		`${machine.root}/usr/lib/os-release`,
		"IMAGE_ID=yurios\nIMAGE_VERSION=2026.12.23.1\n",
	);
	mkdirSync(`${machine.root}/etc/systemd/user`, { recursive: true });
	systemctl("preset-all");
	execFileSync(`${SYSTEM}/mkosi.finalize`, {
		env: { ...process.env, BUILDROOT: machine.root },
	});
	rmSync(`${machine.root}/etc`, { recursive: true });
	const { status, stderr } = boot(
		`${YURIOS_OPTIONS} systemd.wants=kept.service`,
	);
	if (status === 0) return "kept";
	if (status === RESTARTED) return "restarted";
	console.error(stderr);
	return `stuck or ended with ${status}`;
}
