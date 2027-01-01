import { Ring } from "@/client/ui/atoms/ring";
import styles from "@/client/ui/atoms/spinner/index.module.css";

type Props = { onTurn?(): void };

export function Spinner({ onTurn }: Props) {
	return (
		<Ring
			className={styles.spinner}
			length={30}
			onAnimationIteration={onTurn}
		/>
	);
}
