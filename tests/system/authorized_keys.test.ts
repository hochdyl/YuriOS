import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { machine, onAMachine, sh } from "./machine.ts";

onAMachine();

test("only the computers of the list can connect", () => {
	sh(`
		cd ${machine.root}
		ssh-keygen -l -f usr/lib/yurios/authorized_keys
		for name in machine known unknown; do ssh-keygen -q -t ed25519 -N '' -f $name; done
		cat known.pub >> usr/lib/yurios/authorized_keys
		systemd-tmpfiles --root=. --create --prefix=/root
		mkdir dev etc
		mount --bind /dev dev
		cp /etc/passwd etc
	`);
	assert.equal(connect("known"), "root\n");
	assert.equal(connect("unknown"), "");
});

function connect(key: string): string {
	const sshd = `chroot ${machine.root} /usr/bin/sshd -i -f /dev/null -h /machine -oStrictModes=no`;
	return spawnSync(
		"ssh",
		[
			"-F/dev/null",
			"-oBatchMode=yes",
			"-oStrictHostKeyChecking=no",
			"-oUserKnownHostsFile=/dev/null",
			`-oProxyCommand=${sshd}`,
			`-i${machine.root}/${key}`,
			"root@machine",
			"whoami",
		],
		{ encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
	).stdout;
}
