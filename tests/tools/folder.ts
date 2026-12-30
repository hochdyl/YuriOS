import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const PROJECT = path.resolve(import.meta.dirname, "../..");

export function createFolder(): string {
	return mkdtempSync(path.join(os.tmpdir(), "yurios-"));
}

export function write(file: string, text = ""): void {
	mkdirSync(path.dirname(file), { recursive: true });
	writeFileSync(file, text);
}

export function writeProgram(file: string, script: string): void {
	write(file, `#!/bin/sh\n${script}\n`);
	chmodSync(file, 0o755);
}
