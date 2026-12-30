import styles from "@/client/ui/atoms/info-line/index.module.css";

type Props = {
	name: string;
	value?: string;
};

export function InfoLine({ name, value }: Props) {
	return (
		<div className={styles.line}>
			<span className={styles.name}>{name}</span>
			<span>{value}</span>
		</div>
	);
}
