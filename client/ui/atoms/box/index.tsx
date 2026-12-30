import { clsx } from "clsx";
import { type PropsWithChildren, type Ref, useContext } from "react";
import { PageContext } from "@/client/lib/page-context";
import styles from "@/client/ui/atoms/box/index.module.css";

type Props = PropsWithChildren<{
	ref?: Ref<HTMLDivElement>;
	className: string;
	selected?: boolean;
}>;

export function Box({ ref, className, selected, children }: Props) {
	const { color } = useContext(PageContext);
	return (
		<div
			ref={ref}
			className={clsx(styles.box, selected && styles.selected, className)}
			style={{
				background: selected ? `rgb(from ${color} r g b / 88%)` : undefined,
			}}
		>
			{children}
		</div>
	);
}
