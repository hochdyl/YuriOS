import { type MotionValue, useTransform } from "motion/react";
import { easeOutCubic, MotionDiv } from "@/client/lib/motion";
import type { Page } from "@/client/store/page";
import { Icon } from "@/client/ui/atoms/icon";
import back from "@/client/ui/icons/back.svg";
import styles from "@/client/ui/molecules/page-title/index.module.css";

type Props = {
	page: Page;
	first: boolean;
	nextOpeningProgress: MotionValue<number>;
};

export function PageTitle({ page, first, nextOpeningProgress }: Props) {
	const start = first ? 0.38 : 0.2;
	const { openingProgress } = page;
	const arrivalProgress = useTransform(
		openingProgress,
		[start, start + 0.24],
		[0, 1],
		{ ease: easeOutCubic },
	);
	const opacity = useTransform(openingProgress, [start, start + 0.16], [0, 1]);
	const x = useTransform(() => -14 * (1 - arrivalProgress.get()));
	const backX = useTransform(() => 21 * (1 - arrivalProgress.get()));
	const titleOpacity = useTransform(nextOpeningProgress, [0, 0.3], [1, 0.5]);
	return (
		<MotionDiv className={styles.pageTitle} style={{ opacity, x }}>
			{first ? (
				<Icon className={styles.back} icon={back} x={backX} />
			) : (
				<span className={styles.arrow}>›</span>
			)}
			<MotionDiv className={styles.title} style={{ opacity: titleOpacity }}>
				{page.title}
			</MotionDiv>
		</MotionDiv>
	);
}
