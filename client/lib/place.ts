export function getMiddle(element: HTMLElement): { x: number; y: number } {
	const { left, top } = getCorner(element);
	return {
		x: left + element.offsetWidth / 2,
		y: top + element.offsetHeight / 2,
	};
}

export function getCorner(element: HTMLElement): { left: number; top: number } {
	const parent = element.offsetParent;
	const isScreen = element.parentElement?.id === "root";
	if (isScreen || !(parent instanceof HTMLElement)) return { left: 0, top: 0 };
	const { left, top } = getCorner(parent);
	return { left: left + element.offsetLeft, top: top + element.offsetTop };
}
