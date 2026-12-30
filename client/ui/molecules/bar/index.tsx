import { clsx } from "clsx";
import { type MotionValue, useTransform } from "motion/react";
import { MotionDiv } from "@/client/lib/motion";
import styles from "@/client/ui/molecules/bar/index.module.css";

type Props = {
	className: string;
	progress: MotionValue<number>;
	opacity: MotionValue<number>;
};

export function Bar({ className, progress, opacity }: Props) {
	const width = useTransform(() => `${100 * progress.get()}%`);
	return (
		<MotionDiv className={clsx(styles.bar, className)} style={{ opacity }}>
			<MotionDiv className={styles.filled} style={{ width }} />
		</MotionDiv>
	);
}
