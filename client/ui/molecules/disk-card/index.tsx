import type { Disk } from "@/client/lib/api";
import { Box } from "@/client/ui/atoms/box";
import { InfoLine } from "@/client/ui/atoms/info-line";
import styles from "@/client/ui/molecules/disk-card/index.module.css";

const VERSIONS = {
	current: { name: "Version actuelle", color: "var(--info)" },
	previous: { name: "Version précédente", color: "#93b4f8" },
	next: { name: "Prochaine version", color: "#93b4f8" },
};

export function DiskCard({
	totalSize,
	freeSize,
	bootSize,
	systemVersions,
	dataSize,
}: Disk) {
	const parts = [
		{ name: "Démarrage", size: bootSize, color: "#d05fb0" },
		...systemVersions.map(({ name, size }) => ({ ...VERSIONS[name], size })),
		{ name: "Données", size: dataSize, color: "#0f8a8a" },
	];
	return (
		<Box className={styles.disk}>
			<InfoLine
				name="Disque"
				value={`${toGigabytes(freeSize)} Go libres sur ${toGigabytes(totalSize)} Go`}
			/>
			<div className={styles.bar}>
				{parts.map(({ name, size, color }) => (
					<div key={name} style={{ flex: size, background: color }} />
				))}
				{toGigabytes(freeSize) > 0 && (
					<div className={styles.free} style={{ flex: freeSize }} />
				)}
			</div>
			<div className={styles.legend}>
				{parts.map(({ name, size, color }) => (
					<div key={name}>
						<div className={styles.name}>
							<span className={styles.color} style={{ background: color }} />
							{name}
						</div>
						<div>{toGigabytes(size)} Go</div>
					</div>
				))}
			</div>
		</Box>
	);
}

function toGigabytes(bytes: number): number {
	return Math.round(bytes / 1e9);
}
