import {
	AnimatePresence,
	type AnimationScope,
	animate,
	type MotionValue,
	mix,
	useAnimate,
	useMotionValue,
	useTransform,
} from "motion/react";
import { useEffect, useLayoutEffect } from "react";
import {
	getFlightProgress,
	MotionDiv,
	SCROLL_TRANSITION,
	SELECTION_TRANSITION,
} from "@/client/lib/motion";
import { useBackgroundLight } from "@/client/lib/page-context";
import { getMiddle } from "@/client/lib/place";
import { useMessageStore } from "@/client/store/message";
import {
	getOpeningProgress,
	HOME_HIDDEN_PROGRESS,
	usePageStore,
} from "@/client/store/page";
import { useTileStore } from "@/client/store/tile";
import { Badge } from "@/client/ui/atoms/badge";
import { Pop } from "@/client/ui/atoms/pop";
import { Square } from "@/client/ui/atoms/square";
import { Bar } from "@/client/ui/molecules/bar";
import styles from "@/client/ui/molecules/tile/index.module.css";

const SIZE = 190;
const GROWTH = 1.16;
const PLACE_IN_TITLE = { x: 128, y: 98, size: 56 };

const SHAKE = [0, 9, -7, 4, -2, 1, 0];
const SHAKE_DURATION = 0.5;
const PROGRESS_DURATION = 1;

type Props = {
	title: string;
	icon: string;
	color: string;
	selected: boolean;
	ofThePage: boolean;
};

export function Tile({ title, icon, color, selected, ofThePage }: Props) {
	const state = useTileStore(({ tiles }) => tiles[title]);
	const messageId = useMessageStore(({ message }) =>
		message?.tile.source.title === title ? message.id : undefined,
	);
	const scope = useShake(messageId);
	const light = useBackgroundLight(color);
	useLayoutEffect(() => {
		if (selected) light(scope.current);
	}, [selected, light, scope]);
	const selection = useSelection(selected);
	const { grey, barProgress } = useInstalling(state?.installProgress ?? 1);
	const flight = useFlight(ofThePage, scope);
	const opacity = useLeaving(ofThePage);
	const scale = useTransform(
		() =>
			mix(1, GROWTH, selection.get()) *
			mix(1, PLACE_IN_TITLE.size / (SIZE * GROWTH), flight.progress.get()),
	);
	const ringOpacity = useTransform(
		() => selection.get() * flight.ringOpacity.get(),
	);
	const shade = useTransform(() =>
		mix(mix(0.23, 0, selection.get()), 0.55, grey.get()),
	);
	const titleOpacity = useTransform(
		() => mix(0.51, 1, selection.get()) * flight.badgeOpacity.get(),
	);
	return (
		<MotionDiv style={{ opacity }}>
			<div ref={scope} className={styles.tile}>
				<MotionDiv style={{ ...flight.style, scale }}>
					<Square
						color={color}
						icon={icon}
						badge={
							<MotionDiv style={{ opacity: flight.badgeOpacity }}>
								<AnimatePresence>
									{state?.badge && (
										<Pop>
											<Badge value={state.badge} size={46} />
										</Pop>
									)}
								</AnimatePresence>
							</MotionDiv>
						}
						size={SIZE}
						glow={ringOpacity}
						ring={ringOpacity}
						shade={shade}
						grey={grey}
					/>
					<Bar
						className={styles.progress}
						progress={barProgress}
						opacity={grey}
					/>
				</MotionDiv>
				<MotionDiv className={styles.title} style={{ opacity: titleOpacity }}>
					{title}
				</MotionDiv>
			</div>
		</MotionDiv>
	);
}

function useSelection(selected: boolean): MotionValue<number> {
	const selection = useMotionValue(0);
	useEffect(() => {
		animate(selection, selected ? 1 : 0, SELECTION_TRANSITION);
	}, [selection, selected]);
	return selection;
}

function useInstalling(installProgress: number) {
	const grey = useMotionValue(0);
	const barProgress = useMotionValue(0);
	useEffect(() => {
		if (installProgress < 1) {
			animate(grey, 1, SCROLL_TRANSITION);
			animate(barProgress, installProgress, {
				duration: PROGRESS_DURATION,
				ease: "linear",
			});
			return;
		}
		if (!grey.get()) return;
		animate([
			[barProgress, 1, SCROLL_TRANSITION],
			[grey, 0, SCROLL_TRANSITION],
		]);
	}, [installProgress, grey, barProgress]);
	return { grey, barProgress };
}

function useFlight(ofThePage: boolean, scope: AnimationScope<HTMLDivElement>) {
	const openingProgress = usePageStore(({ pages }) =>
		getOpeningProgress(ofThePage ? pages[0] : undefined),
	);
	const progress = useTransform(openingProgress, getFlightProgress);
	const getDistance = (side: "x" | "y") => () =>
		progress.get() &&
		(PLACE_IN_TITLE[side] - getMiddle(scope.current)[side]) * progress.get();
	return {
		progress,
		style: {
			x: useTransform(getDistance("x")),
			y: useTransform(getDistance("y")),
		},
		ringOpacity: useTransform(openingProgress, [0, 0.2], [1, 0]),
		badgeOpacity: useTransform(openingProgress, [0, 0.12], [1, 0]),
	};
}

function useLeaving(ofThePage: boolean): MotionValue<number> {
	const openingProgress = usePageStore(({ pages }) =>
		getOpeningProgress(ofThePage ? undefined : pages[0]),
	);
	return useTransform(openingProgress, [0, HOME_HIDDEN_PROGRESS], [1, 0]);
}

function useShake(messageId?: number) {
	const [scope, animate] = useAnimate<HTMLDivElement>();
	useEffect(() => {
		if (messageId !== undefined)
			animate(
				scope.current,
				{ x: SHAKE },
				{ duration: SHAKE_DURATION, ease: "easeInOut" },
			);
	}, [messageId, animate, scope]);
	return scope;
}
