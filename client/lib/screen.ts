import { animate, motionValue } from "motion/react";
import { api } from "@/client/lib/api";
import { setButtonsEnabled } from "@/client/lib/inputs";
import { easeInOutCubic, easeOutCubic } from "@/client/lib/motion";

const FADE_OUT_DURATION = 0.7;
const FADE_IN_DURATION = 0.5;

export const screenOpacity = motionValue(0);

export async function fadeOutScreen(): Promise<void> {
	setButtonsEnabled(false);
	await animate(screenOpacity, 0, {
		duration: FADE_OUT_DURATION,
		ease: easeInOutCubic,
	});
}

export async function fadeInScreen(): Promise<void> {
	await animate(screenOpacity, 1, {
		duration: FADE_IN_DURATION,
		ease: easeOutCubic,
	});
	setButtonsEnabled(true);
	api.confirmUiReady();
}
