import { clsx } from "clsx";
import type { MotionValue } from "motion/react";
import { MotionImg } from "@/client/lib/motion";
import styles from "@/client/ui/atoms/icon/index.module.css";

type Props = {
	className?: string;
	icon: string;
	rotation?: number;
	x?: MotionValue<number>;
};

export function Icon({ className, icon, rotation, x }: Props) {
	return (
		<MotionImg
			className={clsx(styles.icon, className)}
			src={icon}
			alt=""
			style={{ rotate: rotation, x }}
		/>
	);
}
