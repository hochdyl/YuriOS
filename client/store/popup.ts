import { create } from "zustand";
import { screenOpacity } from "@/client/lib/screen";
import { playSound } from "@/client/lib/sounds";
import type { PopupProps } from "@/client/ui/molecules/popup";

type State = { popup?: PopupProps };

export const usePopupStore = create<State>()(() => ({}));

export function openPopup(popup: PopupProps): void {
	if (screenOpacity.get()) playSound("refused");
	usePopupStore.setState({ popup });
}

export function closePopup(): void {
	playSound("back");
	usePopupStore.setState({ popup: undefined });
}
