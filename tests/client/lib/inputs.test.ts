import { expect } from "@playwright/test";
import { readGamepad } from "@/client/lib/inputs";
import { createGamepad } from "@/tests/tools/gamepad";
import { test } from "@/tests/tools/unit";

test("a gamepad moves, accepts, goes back, searches and erases", () => {
	const pressedButtons = [14, 15, 12, 13, 0, 9, 1, 16, 2, 3].map((button) =>
		readGamepad(createGamepad([button]), new Set()),
	);
	expect(pressedButtons).toEqual([
		[{ move: [-1, 0] }],
		[{ move: [1, 0] }],
		[{ move: [0, -1] }],
		[{ move: [0, 1] }],
		["accept"],
		["accept"],
		["back"],
		["search"],
		["erase"],
		[],
	]);
});

test("an unknown gamepad moves, accepts, goes back, searches and erases", () => {
	const readUnknown = (down: number[], cross = [0, 0]) =>
		readGamepad(
			createGamepad(down, {
				mapping: "",
				axes: [0, 0, 0, 0, 0, 0, ...cross],
			}),
			new Set(),
		);
	expect([readUnknown([], [-1, 0]), readUnknown([], [1, 0])]).toEqual([
		[{ move: [-1, 0] }],
		[{ move: [1, 0] }],
	]);
	expect([readUnknown([], [0, -1]), readUnknown([], [0, 1])]).toEqual([
		[{ move: [0, -1] }],
		[{ move: [0, 1] }],
	]);
	expect([0, 11, 1, 12, 3].map((button) => readUnknown([button]))).toEqual([
		["accept"],
		["accept"],
		["back"],
		["search"],
		["erase"],
	]);
	expect([4, 6, 7, 8, 9, 10, 13, 14].flatMap((i) => readUnknown([i]))).toEqual(
		[],
	);
});

test("a button held down counts once", () => {
	const heldInputs = new Set<string>();
	const pressedButtons = [[0], [0], [], [0]].map((down) =>
		readGamepad(createGamepad(down), heldInputs),
	);
	expect(pressedButtons).toEqual([["accept"], [], [], ["accept"]]);
});

test("two gamepads work together", () => {
	const heldInputs = new Set<string>();
	expect([
		readGamepad(createGamepad([0]), heldInputs),
		readGamepad(createGamepad([0], { index: 1 }), heldInputs),
	]).toEqual([["accept"], ["accept"]]);
});

test("the stick counts once each time it is pushed", () => {
	const heldInputs = new Set<string>();
	const pressedButtons = [0.59, 0.6, 0.9, 0.3, 0.6, 0.29, 0.6, -0.6].map((x) =>
		readGamepad(createGamepad([], { axes: [x, 0] }), heldInputs),
	);
	expect(pressedButtons).toEqual([
		[],
		[{ move: [1, 0] }],
		[],
		[],
		[],
		[],
		[{ move: [1, 0] }],
		[{ move: [-1, 0] }],
	]);
});

test("the stick also goes up and down", () => {
	expect([
		readGamepad(createGamepad([], { axes: [0, -1] }), new Set()),
		readGamepad(createGamepad([], { axes: [0, 1] }), new Set()),
	]).toEqual([[{ move: [0, -1] }], [{ move: [0, 1] }]]);
});
