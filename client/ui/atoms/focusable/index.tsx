import { clsx } from "clsx";
import { type PropsWithChildren, useLayoutEffect, useRef } from "react";
import styles from "@/client/ui/atoms/focusable/index.module.css";

type Props = PropsWithChildren<{
	className?: string;
	selected: boolean;
	onSelect?(): void;
	onPress(): void;
}>;

export function Focusable({
	className,
	selected,
	onSelect,
	onPress,
	children,
}: Props) {
	const button = useRef<HTMLButtonElement>(null);
	useLayoutEffect(() => {
		if (selected) button.current?.focus();
	});
	return (
		<button
			type="button"
			ref={button}
			className={clsx(styles.focusable, className)}
			onFocus={onSelect}
			onClick={onPress}
		>
			{children}
		</button>
	);
}
