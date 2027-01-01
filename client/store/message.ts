import { create } from "zustand";
import { playSound } from "@/client/lib/sounds";
import type { MessageProps } from "@/client/ui/molecules/message";

const MESSAGE_DURATION = 4000;

type State = { message?: MessageProps & { id: number } };

export const useMessageStore = create<State>()(() => ({}));

let nextId = 0;
let messageTimer: ReturnType<typeof setTimeout>;

export function showMessage(message: MessageProps): void {
	playSound("refused");
	clearTimeout(messageTimer);
	useMessageStore.setState({ message: { ...message, id: nextId++ } });
	messageTimer = setTimeout(hideMessage, MESSAGE_DURATION);
}

export function hideMessage(): void {
	useMessageStore.setState({ message: undefined });
}
