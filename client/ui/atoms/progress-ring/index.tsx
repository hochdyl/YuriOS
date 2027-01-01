import { useState } from "react";
import { Ring } from "@/client/ui/atoms/ring";
import { Spinner } from "@/client/ui/atoms/spinner";

type Props = { progress?: number };

export function ProgressRing({ progress }: Props) {
	const [turning, setTurning] = useState(progress === undefined);
	if (turning || progress === undefined)
		return <Spinner onTurn={() => setTurning(progress === undefined)} />;
	return <Ring length={100 * progress} />;
}
