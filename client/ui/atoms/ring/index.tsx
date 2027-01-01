import { clsx } from "clsx";
import styles from "@/client/ui/atoms/ring/index.module.css";

type Props = {
	className?: string;
	length: number;
	onAnimationIteration?(): void;
};

export function Ring({ className, length, onAnimationIteration }: Props) {
	return (
		<svg
			className={clsx(styles.ring, className)}
			viewBox="-12 -12 24 24"
			aria-hidden="true"
			onAnimationIteration={onAnimationIteration}
		>
			<circle className={styles.track} r={8} />
			<circle
				className={styles.arc}
				strokeDasharray={`${length} 100`}
				r={8}
				pathLength={100}
			/>
		</svg>
	);
}
