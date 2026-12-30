import { create } from "zustand";
import type { PopupProps } from "@/client/ui/molecules/popup";

type State = { popup?: PopupProps };

export const usePopupStore = create<State>()(() => ({}));

export function openPopup(popup: PopupProps): void {
	usePopupStore.setState({ popup });
}

export function closePopup(): void {
	usePopupStore.setState({ popup: undefined });
}
