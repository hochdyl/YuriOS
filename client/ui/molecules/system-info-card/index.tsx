import type { SystemInfo } from "@/client/lib/api";
import { useMachineStore } from "@/client/store/machine";
import { Box } from "@/client/ui/atoms/box";
import { InfoLine } from "@/client/ui/atoms/info-line";
import { Rise } from "@/client/ui/atoms/rise";
import { DiskCard } from "@/client/ui/molecules/disk-card";
import styles from "@/client/ui/molecules/system-info-card/index.module.css";

type Props = { systemInfo?: SystemInfo };

export function SystemInfoCard({ systemInfo }: Props) {
	const { ipAddress } = useMachineStore();
	return (
		<Rise className={styles.cards} start={0.26}>
			<Box className={styles.info}>
				<InfoLine name="Version" value={systemInfo?.version} />
				<InfoLine name="Noyau Linux" value={systemInfo?.kernel} />
				<InfoLine name="Adresse réseau" value={ipAddress ?? "Pas de réseau"} />
			</Box>
			{systemInfo?.disk && <DiskCard {...systemInfo.disk} />}
		</Rise>
	);
}
