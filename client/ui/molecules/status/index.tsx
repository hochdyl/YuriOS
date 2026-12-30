import { AnimatePresence } from "motion/react";
import { useMachineStore, useSystemUpdate } from "@/client/store/machine";
import { Pop } from "@/client/ui/atoms/pop";
import { Spinner } from "@/client/ui/atoms/spinner";
import download from "@/client/ui/icons/download.svg";
import offlineIcon from "@/client/ui/icons/offline.svg";
import styles from "@/client/ui/molecules/status/index.module.css";

export function Status() {
	const { offline } = useMachineStore();
	const systemUpdate = useSystemUpdate();
	return (
		<div className={styles.status}>
			<AnimatePresence>
				{systemUpdate === "preparing" && (
					<Pop key="preparing" className={styles.preparing}>
						<img
							className={styles.download}
							src={download}
							alt="Mise à jour en préparation"
						/>
						<Spinner />
					</Pop>
				)}
				{offline && (
					<Pop key="offline">
						<div
							className={styles.offline}
							style={{ mask: `url("${offlineIcon}") center / contain` }}
							role="img"
							aria-label="Hors ligne"
						/>
					</Pop>
				)}
			</AnimatePresence>
		</div>
	);
}
