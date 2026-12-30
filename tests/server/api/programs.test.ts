import { expect } from "@playwright/test";
import { runProgram } from "@/server/api/programs";
import { test } from "@/tests/tools/unit";

test("a program that does not answer in time is stopped", async () => {
	const { programSucceeded } = await runProgram("sleep", ["60"], 100);
	expect(programSucceeded).toBe(false);
});
