import { type MotionValue, useTransform } from "motion/react";
import { MotionDiv } from "@/client/lib/motion";
import type { Page } from "@/client/store/page";
import styles from "@/client/ui/molecules/opened-page/index.module.css";

type Props = {
	page: Page;
	nextOpeningProgress: MotionValue<number>;
	inert: boolean;
};

export function OpenedPage({ page, nextOpeningProgress, inert }: Props) {
	const leavingProgress = useTransform(nextOpeningProgress, [0, 0.26], [0, 1]);
	const opacity = useTransform(() => 1 - leavingProgress.get());
	const y = useTransform(() => -54 * leavingProgress.get() ** 2);
	return (
		<MotionDiv className={styles.page} inert={inert} style={{ opacity, y }}>
			{page.element}
		</MotionDiv>
	);
}
