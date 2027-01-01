import { AnimatePresence, MotionConfig, mix, useTransform } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api } from "@/client/lib/api";
import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/500.css";
import "@fontsource/noto-sans/700.css";
import "@/client/ui/colors.css";
import styles from "@/client/app/app.module.css";
import HomePage from "@/client/app/page";
import { returnToApp, type Tile } from "@/client/app/tile";
import { listenToInputs } from "@/client/lib/inputs";
import {
	FADE_TRANSITION,
	getFlightProgress,
	MotionDiv,
} from "@/client/lib/motion";
import {
	type BackgroundLight,
	createBackgroundLight,
	PageContext,
} from "@/client/lib/page-context";
import { fadeInScreen, screenOpacity } from "@/client/lib/screen";
import { loadSounds, playSound } from "@/client/lib/sounds";
import { listenToMachine } from "@/client/store/machine";
import {
	closePage,
	getFrontPage,
	getOpeningProgress,
	isPageOpen,
	type Page,
	usePageStore,
} from "@/client/store/page";
import { usePopupStore } from "@/client/store/popup";
import { getRunningTile } from "@/client/store/tile";
import { Background, Breadcrumb, OpenedPage, Popup, Status } from "@/client/ui";

type Props = { tiles: Tile[] };

export default function App({ tiles }: Props) {
	const { pages } = usePageStore();
	const { popup } = usePopupStore();
	const [homeLight] = useState(createBackgroundLight);
	const light = useLight(homeLight, pages);
	const zoom = useSyncExternalStore(listenToResize, getZoom);
	const frontPage = getFrontPage(pages);
	useEffect(() => {
		for (const tile of tiles) tile.onMount();
		listenToInputs({
			onBack: () => {
				if (usePopupStore.getState().popup) return;
				if (getRunningTile()) return returnToApp();
				closePage();
			},
			onSearch: () => {
				const runningTile = getRunningTile();
				if (!runningTile) return;
				if (isPageOpen()) return returnToApp();
				runningTile.onSearch();
			},
		});
		listenToMachine();
		Promise.allSettled([loadSounds(), api.fitScreen()]).then(() => {
			playSound("welcome");
			fadeInScreen();
		});
	}, [tiles]);
	const isInert = (page?: Page) => Boolean(popup) || page !== frontPage;
	const getContext = (page?: Page) => ({
		color: page?.tile.color ?? "var(--info)",
		openingProgress: getOpeningProgress(page),
		backgroundLight: page?.backgroundLight ?? homeLight,
	});

	return (
		<MotionConfig
			transition={FADE_TRANSITION}
			transformPagePoint={({ x, y }) => ({
				x: x / zoom,
				y: y / zoom,
			})}
		>
			<MotionDiv
				className={styles.screen}
				style={{ opacity: screenOpacity, zoom }}
			>
				<Background light={light} />
				<PageContext value={getContext()}>
					<HomePage tiles={tiles} inert={isInert()} />
				</PageContext>
				{pages.map((page, i) => (
					<PageContext key={page.id} value={getContext(page)}>
						<OpenedPage
							page={page}
							nextOpeningProgress={getOpeningProgress(pages[i + 1])}
							inert={isInert(page)}
						/>
					</PageContext>
				))}
				<Breadcrumb />
				<Status />
				<PageContext value={getContext(frontPage)}>
					<AnimatePresence>{popup && <Popup {...popup} />}</AnimatePresence>
				</PageContext>
			</MotionDiv>
		</MotionConfig>
	);
}

function useLight(homeLight: BackgroundLight, pages: Page[]): BackgroundLight {
	const getPosition = (side: "x" | "y") => () =>
		pages.reduce(
			(from, { backgroundLight, openingProgress }) =>
				mix(
					from,
					backgroundLight[side].get(),
					getFlightProgress(openingProgress.get()),
				),
			homeLight[side].get(),
		);
	return {
		color: homeLight.color,
		x: useTransform(getPosition("x")),
		y: useTransform(getPosition("y")),
	};
}

function getZoom() {
	return Math.min(innerWidth / 1920, innerHeight / 1080);
}

function listenToResize(onResize: () => void): () => void {
	window.addEventListener("resize", onResize);
	return () => window.removeEventListener("resize", onResize);
}
