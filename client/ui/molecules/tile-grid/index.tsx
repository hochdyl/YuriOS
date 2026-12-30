import { useState } from "react";
import type { Tile as TileSource } from "@/client/app/tile";
import { MotionDiv, SCROLL_TRANSITION } from "@/client/lib/motion";
import { hideMessage, useMessageStore } from "@/client/store/message";
import { usePageStore } from "@/client/store/page";
import { Focusable } from "@/client/ui/atoms/focusable";
import { Tile } from "@/client/ui/molecules/tile";
import styles from "@/client/ui/molecules/tile-grid/index.module.css";

const MAX_COLUMNS = 5;
const VISIBLE_ROWS = 2;
const COLUMN_WIDTH = 246;
const ROW_HEIGHT = 310;

type Props = { tiles: TileSource[] };

export function TileGrid({ tiles }: Props) {
	const [selected, select] = useState(0);
	const { message } = useMessageStore();
	const pageTile = usePageStore((state) => state.pages[0]?.tile);
	const rows = Math.ceil(tiles.length / MAX_COLUMNS);
	const columns = Math.ceil(tiles.length / rows);
	const getRow = (i: number) => Math.floor(i / columns);
	const rowsAbove = Math.max(0, getRow(selected) - VISIBLE_ROWS + 1);
	const hiddenOpacity = message ? 0 : 0.2;
	return (
		<MotionDiv
			role="listbox"
			className={styles.tiles}
			layout="position"
			style={{
				gridTemplateColumns: `repeat(${columns}, ${COLUMN_WIDTH}px)`,
				gridAutoRows: ROW_HEIGHT,
				height: VISIBLE_ROWS * ROW_HEIGHT,
				top: -rowsAbove * ROW_HEIGHT,
			}}
			transition={SCROLL_TRANSITION}
		>
			{tiles.map((tile, i) => {
				const { title, icon, color } = tile;
				const isSelected = i === selected;
				const visibleRow = getRow(i) - rowsAbove;
				const isVisible = visibleRow >= 0 && visibleRow < VISIBLE_ROWS;
				return (
					<MotionDiv
						key={title}
						role="option"
						aria-selected={isSelected}
						aria-label={title}
						animate={{ opacity: isVisible ? 1 : hiddenOpacity }}
					>
						<Focusable
							selected={isSelected}
							onSelect={() => {
								if (!isSelected) hideMessage();
								select(i);
							}}
							onPress={() => {
								hideMessage();
								tile.onPress();
							}}
						>
							<Tile
								title={title}
								icon={icon}
								color={color}
								selected={isSelected}
								ofThePage={tile === pageTile}
							/>
						</Focusable>
					</MotionDiv>
				);
			})}
		</MotionDiv>
	);
}
