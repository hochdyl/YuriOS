import { clsx } from "clsx";
import type { ReactElement, Ref } from "react";
import { Box } from "@/client/ui/atoms/box";
import styles from "@/client/ui/molecules/list-button/index.module.css";

type Props = {
	ref?: Ref<HTMLDivElement>;
	title: string;
	detail: string;
	icon?: ReactElement;
	selected: boolean;
};

export function ListButton({ ref, title, detail, icon, selected }: Props) {
	return (
		<Box
			ref={ref}
			className={clsx(styles.button, selected && styles.selected)}
			selected={selected}
		>
			<div className={styles.title}>{title}</div>
			<div className={styles.detail}>{detail}</div>
			<div className={styles.icon}>{icon}</div>
		</Box>
	);
}
