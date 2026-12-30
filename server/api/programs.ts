import {
	type ChildProcessWithoutNullStreams,
	execFile,
} from "node:child_process";

type ProgramResult = {
	output: string;
	errorOutput: string;
	programSucceeded: boolean;
};

export function runProgram(
	program: string,
	params: string[],
	timeout?: number,
): Promise<ProgramResult> {
	return new Promise((resolve) =>
		execFile(program, params, { timeout }, (error, output, errorOutput) =>
			resolve({ output, errorOutput, programSucceeded: !error }),
		),
	);
}

export async function listenToProgram(
	program: ChildProcessWithoutNullStreams,
	change: RegExp,
	onChange: () => Promise<void>,
): Promise<void> {
	program.on("error", console.error);
	await onChange();
	for await (const output of program.stdout)
		if (change.test(output)) await onChange();
}
