import type { Tile } from "@/client/app/tile";
import { MotionDiv } from "@/client/lib/motion";
import { Badge } from "@/client/ui/atoms/badge";
import { Square } from "@/client/ui/atoms/square";
import styles from "@/client/ui/molecules/message/index.module.css";

export type MessageProps = {
	tile: { source: Tile; badge?: string; loading?: boolean };
	message: string;
};

export function Message({ tile, message }: MessageProps) {
	return (
		<MotionDiv
			role="alert"
			className={styles.message}
			initial={{ opacity: 0, y: 90 }}
			animate={{ opacity: 1, y: 0 }}
			exit={{ opacity: 0, y: 50 }}
		>
			<Square
				color={tile.source.color}
				icon={tile.source.icon}
				loading={tile.loading}
				badge={tile.badge ? <Badge value={tile.badge} size={24} /> : undefined}
				size={48}
			/>
			<span className={styles.text}>{message}</span>
		</MotionDiv>
	);
}
