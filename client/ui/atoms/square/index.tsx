import {
	type MotionValue,
	resolveMotionValue,
	useTransform,
} from "motion/react";
import type { ReactElement } from "react";
import { MotionDiv } from "@/client/lib/motion";
import { Spinner } from "@/client/ui/atoms/spinner";
import styles from "@/client/ui/atoms/square/index.module.css";

type AnimatableNumber = number | MotionValue<number>;

type Props = {
	color: string;
	icon: string;
	loading?: boolean;
	badge?: ReactElement;
	size: number;
	glow?: AnimatableNumber;
	ring?: AnimatableNumber;
	shade?: AnimatableNumber;
	grey?: AnimatableNumber;
};

export function Square({
	color,
	icon,
	loading,
	badge,
	size,
	glow = 0,
	ring = 0,
	shade = 0,
	grey = 0,
}: Props) {
	const filter = useTransform(() => `grayscale(${resolveMotionValue(grey)})`);
	return (
		<div className={styles.square} style={{ color, fontSize: size }}>
			<MotionDiv className={styles.glow} style={{ opacity: glow }} />
			<MotionDiv className={styles.face} style={{ filter }}>
				{loading ? <Spinner /> : <img src={icon} alt="" />}
			</MotionDiv>
			<MotionDiv className={styles.shade} style={{ opacity: shade }} />
			<MotionDiv className={styles.ring} style={{ opacity: ring }} />
			<div className={styles.badge}>{badge}</div>
		</div>
	);
}
