import { AnimatePresence, useTransform } from "motion/react";
import { useEffect, useRef } from "react";
import styles from "@/client/app/page.module.css";
import type { Tile } from "@/client/app/tile";
import { easeOutCubic, MotionDiv } from "@/client/lib/motion";
import { useMachineStore } from "@/client/store/machine";
import { useMessageStore } from "@/client/store/message";
import { getOpeningProgress, usePageStore } from "@/client/store/page";
import { openPopup } from "@/client/store/popup";
import { Message, TileGrid } from "@/client/ui";
import logo from "@/client/ui/icons/logo.svg";

type Props = {
	tiles: Tile[];
	inert: boolean;
};

export default function HomePage({ tiles, inert }: Props) {
	const openingProgress = usePageStore((state) =>
		getOpeningProgress(state.pages[0]),
	);
	const { message } = useMessageStore();
	useStartFailedPopup();
	const brandOpacity = useTransform(openingProgress, [0, 0.16], [1, 0]);
	const brandY = useTransform(openingProgress, [0, 0.2], [0, -22], {
		ease: easeOutCubic,
	});

	return (
		<div className={styles.home} inert={inert}>
			<MotionDiv
				className={styles.brand}
				style={{ opacity: brandOpacity, y: brandY }}
			>
				<img className={styles.logo} src={logo} alt="" />
				<div className={styles.name}>YuriOS</div>
			</MotionDiv>
			<TileGrid tiles={tiles} />
			<AnimatePresence>
				{message && <Message key={message.id} {...message} />}
			</AnimatePresence>
		</div>
	);
}

function useStartFailedPopup(): void {
	const startFailed = useMachineStore(
		(state) => state.systemUpdate === "startFailed",
	);
	const popupOpened = useRef(false);
	useEffect(() => {
		if (!startFailed || popupOpened.current) return;
		popupOpened.current = true;
		openPopup({
			icon: logo,
			title: "La box n'a pas pu redémarrer après la mise à jour",
			detail: "La version précédente a été rétablie",
		});
	}, [startFailed]);
}
