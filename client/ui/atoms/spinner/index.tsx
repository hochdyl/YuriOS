import styles from "@/client/ui/atoms/spinner/index.module.css";

export function Spinner() {
	return (
		<svg className={styles.spinner} viewBox="-12 -12 24 24" aria-hidden="true">
			<circle className={styles.track} r={8} />
			<circle className={styles.arc} r={8} pathLength={100} />
		</svg>
	);
}
