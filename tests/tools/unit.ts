import { rmSync } from "node:fs";
import path from "node:path";
import { test as base } from "@playwright/test";
import { createFolder, writeProgram } from "@/tests/tools/folder";

type Unit = {
	programs: Record<string, string>;
	computer: { folder: string; errors: unknown[] };
};

export const test = base.extend<Unit>({
	programs: [{}, { option: true }],
	computer: [
		async ({ programs }, use) => {
			const { PATH } = process.env;
			const { error } = console;
			const folder = createFolder();
			const errors: unknown[] = [];
			for (const [name, script] of Object.entries(programs))
				writeProgram(path.join(folder, name), `cd ${folder}\n${script}`);
			process.env.PATH = `${folder}:${PATH}`;
			console.error = (...params) => errors.push(...params);
			await use({ folder, errors });
			console.error = error;
			process.env.PATH = PATH;
			rmSync(folder, { recursive: true });
		},
		{ auto: true },
	],
});
