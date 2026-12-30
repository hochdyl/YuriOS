import { useTransform } from "motion/react";
import { type PropsWithChildren, useContext } from "react";
import { easeOutQuint, MotionDiv } from "@/client/lib/motion";
import { PageContext } from "@/client/lib/page-context";

type Props = PropsWithChildren<{
	className?: string;
	start: number;
}>;

export function Rise({ className, start, children }: Props) {
	const { openingProgress } = useContext(PageContext);
	const opacity = useTransform(openingProgress, [start, start + 0.22], [0, 1]);
	const y = useTransform(openingProgress, [start, start + 0.4], [64, 0], {
		ease: easeOutQuint,
	});
	return (
		<MotionDiv
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
		>
			<MotionDiv className={className} style={{ opacity, y }}>
				{children}
			</MotionDiv>
		</MotionDiv>
	);
}
