import { globSync, readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { PROJECT, write } from "@/tests/tools/folder";
import { test } from "@/tests/tools/unit";

function getMissingVariables(folder: string): string[] {
	const texts = globSync(`${folder}/**/*.{ts,tsx,css}`).map((file) =>
		readFileSync(file, "utf8"),
	);
	const getVariableNames = (pattern: RegExp) =>
		new Set(
			texts.flatMap((text) =>
				[...text.matchAll(pattern)].map(([, name]) => name),
			),
		);
	const written = getVariableNames(/(--[\w-]+)\s*:/g);
	return [...getVariableNames(/var\((--[\w-]+)/g)]
		.filter((name) => !written.has(name))
		.sort();
}

test("every CSS variable we use exists", () => {
	expect(getMissingVariables(`${PROJECT}/client`)).toEqual([]);
});

test("a missing or misspelled variable is found", ({ computer }) => {
	write(
		`${computer.folder}/a.css`,
		":root {\n\t--success: teal;\n}\n.a {\n\tcolor: var(--success);\n\tbackground: var(--error);\n}\n",
	);
	write(
		`${computer.folder}/b.tsx`,
		'const style = { color: "var(--sucess)" };\n',
	);
	expect(getMissingVariables(computer.folder)).toEqual(["--error", "--sucess"]);
});
