const SOUND_NAMES = [
	"move",
	"press",
	"open",
	"back",
	"refused",
	"welcome",
	"leave",
] as const;

export type SoundName = (typeof SOUND_NAMES)[number];

const sounds = new Map<SoundName, AudioBuffer>();
let speaker: AudioContext;

export async function loadSounds(): Promise<void> {
	speaker = new AudioContext();
	await Promise.all(
		SOUND_NAMES.map(async (name) => {
			const file = await fetch(new URL(`./${name}.ogg`, import.meta.url));
			const content = await file.arrayBuffer();
			sounds.set(name, await speaker.decodeAudioData(content));
		}),
	);
}

export async function playSound(name: SoundName): Promise<void> {
	const buffer = sounds.get(name);
	if (!buffer) return;
	const sound = new AudioBufferSourceNode(speaker, { buffer });
	sound.connect(speaker.destination);
	sound.start();
	await new Promise((resolve) => setTimeout(resolve, 1000 * buffer.duration));
}
