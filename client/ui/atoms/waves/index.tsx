import styles from "@/client/ui/atoms/waves/index.module.css";

export function Waves() {
	return (
		<svg
			className={styles.waves}
			viewBox="-300 -300 600 600"
			aria-hidden="true"
		>
			<circle />
			<circle />
			<circle />
		</svg>
	);
}
