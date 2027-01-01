import { animate, motionValue } from "motion/react";
import { api } from "@/client/lib/api";
import { setButtonsEnabled } from "@/client/lib/inputs";
import { easeInCubic, easeInOutCubic, easeOutCubic } from "@/client/lib/motion";

const FADE_OUT_TRANSITION = { duration: 0.7, ease: easeInOutCubic };
const FADE_IN_TRANSITION = { duration: 0.5, ease: easeOutCubic };
export const RETURN_TRANSITION = { duration: 0.45, ease: easeInCubic };

export const screenOpacity = motionValue(0);

export async function fadeOutScreen(
	transition = FADE_OUT_TRANSITION,
): Promise<void> {
	setButtonsEnabled(false);
	api.setWindowOpaque(false);
	await animate(screenOpacity, 0, transition);
}

export async function fadeInScreen(): Promise<void> {
	await animate(screenOpacity, 1, FADE_IN_TRANSITION);
	api.setWindowOpaque(true);
	setButtonsEnabled(true);
	api.confirmUiReady();
}
