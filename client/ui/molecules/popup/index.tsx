import { useContext } from "react";
import { MotionDiv } from "@/client/lib/motion";
import { PageContext } from "@/client/lib/page-context";
import { closePopup } from "@/client/store/popup";
import { Badge } from "@/client/ui/atoms/badge";
import { Box } from "@/client/ui/atoms/box";
import { Focusable } from "@/client/ui/atoms/focusable";
import { Square } from "@/client/ui/atoms/square";
import styles from "@/client/ui/molecules/popup/index.module.css";

export type PopupProps = {
	icon: string;
	title: string;
	detail: string;
};

export function Popup({ icon, title, detail }: PopupProps) {
	const { color } = useContext(PageContext);
	return (
		<MotionDiv
			className={styles.over}
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
		>
			<MotionDiv
				className={styles.popup}
				role="alertdialog"
				style={{
					backgroundImage: `radial-gradient(80% 74% at 50% 0%, rgb(from ${color} r g b / 46%), transparent)`,
				}}
				initial={{ scale: 0.94 }}
				animate={{ scale: 1 }}
			>
				<Square
					color={color}
					icon={icon}
					badge={<Badge value="!" size={48} />}
					size={132}
					glow={1}
				/>
				<p className={styles.title}>{title}</p>
				<p className={styles.detail}>{detail}</p>
				<Focusable selected onPress={closePopup}>
					<Box className={styles.button} selected>
						OK
					</Box>
				</Focusable>
			</MotionDiv>
		</MotionDiv>
	);
}
