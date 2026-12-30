export function createGamepad(down: number[], other: Partial<Gamepad> = {}) {
	return {
		index: 0,
		mapping: "standard" as const,
		axes: [0, 0],
		buttons: Array.from({ length: 17 }, (_, i) => ({
			pressed: down.includes(i),
			touched: down.includes(i),
			value: Number(down.includes(i)),
		})),
		...other,
	};
}
