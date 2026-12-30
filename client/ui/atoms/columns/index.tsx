import type { PropsWithChildren } from "react";
import styles from "@/client/ui/atoms/columns/index.module.css";

export function Columns({ children }: PropsWithChildren) {
	return <div className={styles.columns}>{children}</div>;
}
