import { animate, type MotionValue, motionValue } from "motion/react";
import {
	createContext,
	type RefCallback,
	useCallback,
	useContext,
} from "react";
import { SELECTION_TRANSITION } from "@/client/lib/motion";
import { getMiddle } from "@/client/lib/place";

export type BackgroundLight = {
	color: MotionValue<string>;
	x: MotionValue<number>;
	y: MotionValue<number>;
};

export function createBackgroundLight(): BackgroundLight {
	return { color: motionValue(""), x: motionValue(0), y: motionValue(0) };
}

export const PageContext = createContext({
	color: "",
	openingProgress: motionValue(0),
	backgroundLight: createBackgroundLight(),
});

export function useBackgroundLight(
	tileColor?: string,
): RefCallback<HTMLElement> {
	const { backgroundLight } = useContext(PageContext);
	return useCallback(
		(element) => {
			if (!element) return;
			const { x, y } = getMiddle(element);
			const isLit = backgroundLight.x.get() !== 0;
			const transition = isLit ? SELECTION_TRANSITION : { duration: 0 };
			if (tileColor) animate(backgroundLight.color, tileColor, transition);
			animate(backgroundLight.x, x, transition);
			animate(backgroundLight.y, y, transition);
		},
		[backgroundLight, tileColor],
	);
}
