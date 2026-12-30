import type { PropsWithChildren } from "react";
import { MotionDiv } from "@/client/lib/motion";

type Props = PropsWithChildren<{ className?: string }>;

export function Pop({ className, children }: Props) {
	return (
		<MotionDiv
			className={className}
			initial={{ opacity: 0, scale: 0.4 }}
			animate={{ opacity: 1, scale: 1 }}
			exit={{ opacity: 0, scale: 0.4 }}
		>
			{children}
		</MotionDiv>
	);
}
