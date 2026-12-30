import styles from "@/client/ui/atoms/badge/index.module.css";

type Props = {
	value: string;
	size?: number;
};

export function Badge({ value, size }: Props) {
	return (
		<div className={styles.badge} style={{ fontSize: size }}>
			<span>{value}</span>
		</div>
	);
}
