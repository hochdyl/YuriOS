import { MotionDiv } from "@/client/lib/motion";
import type { BackgroundLight } from "@/client/lib/page-context";
import styles from "@/client/ui/atoms/background/index.module.css";

type Props = { light: BackgroundLight };

export function Background({ light }: Props) {
	return <MotionDiv className={styles.light} style={light} />;
}
