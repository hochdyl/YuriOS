import { motion, transform } from "motion/react";

export const { div: MotionDiv, img: MotionImg } = motion;

export function easeInCubic(progress: number): number {
	return progress ** 3;
}

export function easeOutCubic(progress: number): number {
	return 1 - (1 - progress) ** 3;
}

export function easeOutQuint(progress: number): number {
	return 1 - (1 - progress) ** 5;
}

export function easeInOutCubic(progress: number): number {
	return progress < 0.5 ? 4 * progress ** 3 : 1 - 4 * (1 - progress) ** 3;
}

function easeOutExpo(progress: number): number {
	return (1 - 0.002 ** progress) / 0.998;
}

export const FADE_TRANSITION = { duration: 0.4, ease: easeOutCubic };
export const SCROLL_TRANSITION = { duration: 0.56, ease: easeOutExpo };
export const SELECTION_TRANSITION = { duration: 0.78, ease: easeOutExpo };

export function getFlightProgress(openingProgress: number): number {
	const progress = transform(openingProgress, [0.02, 0.46], [0, 1]);
	return 1 - (1 - progress ** 1.75) ** 5.25;
}
