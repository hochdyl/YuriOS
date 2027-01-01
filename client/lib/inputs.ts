import { getCorner } from "@/client/lib/place";
import { playSound } from "@/client/lib/sounds";

type Button =
	{ move: [number, number] } | "accept" | "back" | "search" | "erase";

const LEFT: Button = { move: [-1, 0] };
const RIGHT: Button = { move: [1, 0] };
const UP: Button = { move: [0, -1] };
const DOWN: Button = { move: [0, 1] };

const KEYS: Record<string, Button> = {
	ArrowLeft: LEFT,
	ArrowRight: RIGHT,
	ArrowUp: UP,
	ArrowDown: DOWN,
	Enter: "accept",
	" ": "accept",
	Escape: "back",
	Backspace: "back",
};

const GAMEPAD_BUTTONS: Record<string, Record<number, Button>> = {
	standard: {
		0: "accept",
		1: "back",
		2: "erase",
		9: "accept",
		12: UP,
		13: DOWN,
		14: LEFT,
		15: RIGHT,
		16: "search",
	},
	"": {
		0: "accept",
		1: "back",
		3: "erase",
		11: "accept",
		12: "search",
	},
};
const STOP_BUTTONS: Record<string, number[]> = {
	standard: [4, 5, 8, 9],
	"": [6, 7, 10, 11],
};
const GAMEPAD_AXES: Record<number, [Button, Button]> = {
	0: [LEFT, RIGHT],
	1: [UP, DOWN],
	6: [LEFT, RIGHT],
	7: [UP, DOWN],
};
const PRESS_THRESHOLD = 0.6;
const RELEASE_THRESHOLD = 0.3;
const READ_INTERVAL = 4;

let buttonsEnabled = false;

export function setButtonsEnabled(enabled: boolean): void {
	buttonsEnabled = enabled;
}

type Listeners = { onBack(): void; onSearch(): void };

export function listenToInputs({ onBack, onSearch }: Listeners): void {
	const heldInputs = new Set<string>();
	const pressButton = (button: Button) => {
		if (button === "search") return onSearch();
		if (!buttonsEnabled) return;
		if (button === "back") return onBack();
		if (button === "accept") return getFocused()?.click();
		if (button === "erase") return pressErase();
		const focused = getFocused();
		moveFocus(button.move);
		if (getFocused() !== focused) playSound("move");
	};
	window.addEventListener("mousedown", (event) => event.preventDefault());
	window.addEventListener("keydown", (event) => {
		const button = KEYS[event.key];
		if (!button) return;
		event.preventDefault();
		if (!event.repeat) pressButton(button);
	});
	setInterval(() => {
		for (const gamepad of navigator.getGamepads()) {
			if (!gamepad) continue;
			for (const button of readGamepad(gamepad, heldInputs))
				pressButton(button);
			const stopButtons = STOP_BUTTONS[gamepad.mapping];
			if (stopButtons.every((index) => gamepad.buttons[index]?.pressed))
				window.api.stopCommand();
		}
	}, READ_INTERVAL);
}

function pressErase(): void {
	getFocused()?.dispatchEvent(
		new KeyboardEvent("keydown", { key: "Erase", bubbles: true }),
	);
}

function getFocused(): HTMLElement | undefined {
	const focused = document.activeElement;
	return focused instanceof HTMLElement ? focused : undefined;
}

function moveFocus([right, down]: [number, number]): void {
	const focused = getFocused();
	const focusables = document.querySelectorAll<HTMLElement>(
		":is(button, input):not([inert] *)",
	);
	const rows = [
		...Map.groupBy(focusables, (element) => getCorner(element).top).values(),
	];
	const row = rows.find((row) => focused && row.includes(focused));
	if (!focused || !row) return;
	if (right) {
		row.at((row.indexOf(focused) + right) % row.length)?.focus();
		return;
	}
	const { left } = getCorner(focused);
	const nextRow = rows[rows.indexOf(row) + down];
	const next = nextRow?.find(
		(element) => getCorner(element).left + element.offsetWidth > left,
	);
	(next ?? nextRow?.at(-1))?.focus();
}

export function readGamepad(
	gamepad: Pick<Gamepad, "index" | "mapping" | "buttons" | "axes">,
	heldInputs: Set<string>,
): Button[] {
	const pressedButtons: Button[] = [];
	const buttons = Object.entries(GAMEPAD_BUTTONS[gamepad.mapping]);
	for (const [index, button] of buttons) {
		const id = `${gamepad.index} button ${index}`;
		const value = gamepad.buttons[Number(index)]?.pressed ? 1 : 0;
		if (isJustPressed(id, value, heldInputs)) pressedButtons.push(button);
	}
	for (const [index, [negative, positive]] of Object.entries(GAMEPAD_AXES)) {
		const id = `${gamepad.index} axis ${index}`;
		const value = gamepad.axes[Number(index)];
		if (isJustPressed(`${id} -`, -value, heldInputs))
			pressedButtons.push(negative);
		if (isJustPressed(`${id} +`, value, heldInputs))
			pressedButtons.push(positive);
	}
	return pressedButtons;
}

function isJustPressed(
	id: string,
	value: number,
	heldInputs: Set<string>,
): boolean {
	const wasHeld = heldInputs.has(id);
	if (value >= PRESS_THRESHOLD) heldInputs.add(id);
	if (value < RELEASE_THRESHOLD) heldInputs.delete(id);
	return !wasHeld && heldInputs.has(id);
}
