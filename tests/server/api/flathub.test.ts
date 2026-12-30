import { setTimeout } from "node:timers/promises";
import { expect } from "@playwright/test";
import { watchAppInstallProgress } from "@/server/api/flathub";
import { write } from "@/tests/tools/folder";
import { test } from "@/tests/tools/unit";

const STREMIO = "com.stremio.Stremio";
const KODI = "tv.kodi.Kodi";
const THREE_STEPS = `
Required runtime for ${STREMIO}/x86_64/stable (runtime/org.freedesktop.Platform/x86_64/25.08) found in remote flathub

 1.	   	${STREMIO}.Locale	stable	i	flathub	< 253.2 MB
 2.	   	${STREMIO}	stable	i	flathub	< 58.1 MB
 3.	   	${KODI}	stable	i	flathub	< 91.0 MB

`;
const ONE_STEP = `
 1.	   	${STREMIO}	stable	i	flathub	< 55.1 MB

`;

test.use({ programs: { flatpak: '[ -e "$2" ]' } });

function watchProgress(appId: string, folder: string) {
	const received: number[] = [];
	const end = watchAppInstallProgress(
		appId,
		(progress) => received.push(progress),
		`${folder}/output`,
	);
	return { received, end, getLastProgress: () => received.at(-1) };
}

test("each app has its own progress", async ({ computer: { folder } }) => {
	const stremio = watchProgress(STREMIO, folder);
	const kodi = watchProgress(KODI, folder);
	for (const [line, stremioProgress, kodiProgress] of [
		["Installing 1/3… ██████████            50%  3.4 MB/s", 0.25, 0.5 / 3],
		["Updating 2/3…", 0.5, 1 / 3],
		["Installing 3/3… ██████████            50%", 0.99, 2.5 / 3],
	] as const) {
		write(`${folder}/output`, `${THREE_STEPS}Installing 1/3…\n${line}\n`);
		await expect.poll(stremio.getLastProgress).toBe(stremioProgress);
		await expect.poll(kodi.getLastProgress).toBe(kodiProgress);
	}
	write(`${folder}/${STREMIO}`);
	write(`${folder}/${KODI}`);
	await Promise.all([stremio.end, kodi.end]);
});

test("a single app has a progress too", async ({ computer: { folder } }) => {
	const stremio = watchProgress(STREMIO, folder);
	write(`${folder}/output`, `${ONE_STEP}Installing… ███████████▍          57%`);
	await expect.poll(stremio.getLastProgress).toBe(0.57);
	write(`${folder}/${STREMIO}`);
	await stremio.end;
});

test("nothing is sent while flatpak writes nothing", async ({
	computer: { folder },
}) => {
	const stremio = watchProgress(STREMIO, folder);
	await setTimeout(300);
	expect(stremio.received).toEqual([0]);
	write(`${folder}/${STREMIO}`);
	await stremio.end;
});

test("the progress of an installed app is 1", async ({
	computer: { folder },
}) => {
	write(`${folder}/${STREMIO}`);
	const stremio = watchProgress(STREMIO, folder);
	await stremio.end;
	expect(stremio.received).toEqual([1]);
});
