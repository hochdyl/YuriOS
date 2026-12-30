import { AnimatePresence } from "motion/react";
import { Icon } from "@/client/ui/atoms/icon";
import { Rise } from "@/client/ui/atoms/rise";
import { Waves } from "@/client/ui/atoms/waves";
import styles from "@/client/ui/molecules/wireless-scan/index.module.css";

type Props = {
	icon: string;
	unavailableIcon: string;
	isAvailable: boolean;
};

export function WirelessScan({ icon, unavailableIcon, isAvailable }: Props) {
	return (
		<div className={styles.scan}>
			<AnimatePresence>
				{isAvailable ? (
					<Rise key="search" className={styles.search} start={0.3}>
						<Waves />
						<Icon icon={icon} />
					</Rise>
				) : (
					<Rise key="unavailable" start={0.2}>
						<Icon className={styles.unavailable} icon={unavailableIcon} />
					</Rise>
				)}
			</AnimatePresence>
		</div>
	);
}
