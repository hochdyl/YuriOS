import { animate, type MotionValue, motionValue } from "motion/react";
import type { ReactElement } from "react";
import { create } from "zustand";
import type { Tile } from "@/client/app/tile";
import {
	type BackgroundLight,
	createBackgroundLight,
} from "@/client/lib/page-context";

const OPENING_DURATION = 0.66;
const CLOSING_DURATION = 0.49;

export type Page = {
	id: number;
	tile: Tile;
	element: ReactElement;
	title: string;
	openingProgress: MotionValue<number>;
	backgroundLight: BackgroundLight;
	isClosing: boolean;
};

type State = { pages: Page[] };

export const usePageStore = create<State>()(() => ({ pages: [] }));

const NO_PROGRESS = motionValue(0);
let nextId = 0;

export function openPage(
	element: ReactElement,
	title: string,
	tile?: Tile,
): void {
	const { pages } = usePageStore.getState();
	const index = pages.filter((page) => !page.isClosing).length;
	const openingProgress = motionValue(getOpeningProgress(pages[index]).get());
	const page = {
		id: nextId++,
		tile: tile ?? pages[0].tile,
		element,
		title,
		openingProgress,
		backgroundLight: createBackgroundLight(),
		isClosing: false,
	};
	usePageStore.setState({ pages: pages.toSpliced(index, 1, page) });
	animate(openingProgress, OPENING_DURATION, {
		duration: OPENING_DURATION - openingProgress.get(),
		ease: "linear",
	});
}

export async function closePage(): Promise<void> {
	const { pages } = usePageStore.getState();
	const frontPage = getFrontPage(pages);
	if (!frontPage) return;
	const { id, openingProgress } = frontPage;
	usePageStore.setState({
		pages: pages.with(pages.indexOf(frontPage), {
			...frontPage,
			isClosing: true,
		}),
	});
	await animate(openingProgress, 0, {
		duration: CLOSING_DURATION,
		ease: "linear",
	});
	usePageStore.setState(({ pages }) => ({
		pages: pages.filter((page) => page.id !== id),
	}));
}

export function removeAllPages(): void {
	usePageStore.setState({ pages: [] });
}

export function getFrontPage(pages: Page[]): Page | undefined {
	return pages.findLast((page) => !page.isClosing);
}

export function getOpeningProgress(page?: Page): MotionValue<number> {
	return page?.openingProgress ?? NO_PROGRESS;
}
