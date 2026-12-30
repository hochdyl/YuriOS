import { clsx } from "clsx";
import { AnimatePresence } from "motion/react";
import { type ReactElement, useState } from "react";
import { MotionDiv, SCROLL_TRANSITION } from "@/client/lib/motion";
import { useBackgroundLight } from "@/client/lib/page-context";
import { Focusable } from "@/client/ui/atoms/focusable";
import { Icon } from "@/client/ui/atoms/icon";
import { Rise } from "@/client/ui/atoms/rise";
import back from "@/client/ui/icons/back.svg";
import styles from "@/client/ui/molecules/list/index.module.css";
import { ListButton } from "@/client/ui/molecules/list-button";

const GAP = 16;
const VISIBLE_ROWS = 5;

type Item = {
	id: string;
	title: string;
	detail: string;
	icon?: ReactElement;
	onPress(): void;
};

type Props = {
	items: Item[];
	emptyText?: string;
};

export function List({ items, emptyText }: Props) {
	const [{ id, row }, select] = useState({ id: "", row: 0 });
	const selected =
		items.find((item) => item.id === id) ?? items[row] ?? items.at(-1);
	const selectedRow = items.indexOf(selected);
	if (selected && (selected.id !== id || selectedRow !== row))
		select({ id: selected.id, row: selectedRow });
	const rowsAbove = Math.max(
		0,
		Math.min(
			selectedRow - Math.floor(VISIBLE_ROWS / 2),
			items.length - VISIBLE_ROWS,
		),
	);
	const rowsBelow = items.length - VISIBLE_ROWS - rowsAbove;

	const light = useBackgroundLight();

	return (
		<div className={styles.list}>
			<MotionDiv
				className={styles.buttons}
				animate={{
					y: `calc(${-rowsAbove / VISIBLE_ROWS} * (100% + ${GAP}px))`,
				}}
				transition={SCROLL_TRANSITION}
				style={{ gap: GAP }}
			>
				<AnimatePresence initial={false} mode="popLayout">
					{items.map((item, i) => {
						const isSelected = item === selected;
						const visibleRow = i - rowsAbove;
						const isVisible = visibleRow >= 0 && visibleRow < VISIBLE_ROWS;
						return (
							<MotionDiv
								key={item.id}
								layout="position"
								initial={{ y: 40 }}
								animate={{ y: 0, opacity: isVisible ? 1 : 0 }}
							>
								<Rise className={styles.row} start={0.2 + 0.03 * visibleRow}>
									<Focusable
										selected={isSelected}
										onSelect={() => select({ id: item.id, row: i })}
										onPress={item.onPress}
									>
										<ListButton
											ref={i === selectedRow - rowsAbove ? light : undefined}
											{...item}
											selected={isSelected}
										/>
									</Focusable>
								</Rise>
							</MotionDiv>
						);
					})}
					{!items.length && (
						<div key={emptyText} ref={light} className={styles.empty}>
							<Rise start={0.2}>{emptyText}</Rise>
						</div>
					)}
				</AnimatePresence>
			</MotionDiv>
			<Rise className={styles.arrows} start={0.3}>
				<Icon
					className={clsx(rowsAbove > 0 && styles.visible)}
					icon={back}
					rotation={90}
				/>
				<Icon
					className={clsx(rowsBelow > 0 && styles.visible)}
					icon={back}
					rotation={-90}
				/>
			</Rise>
		</div>
	);
}
