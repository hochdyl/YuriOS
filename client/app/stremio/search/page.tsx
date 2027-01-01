import { useState } from "react";
import { Columns, Keyboard } from "@/client/ui";

type Props = { onSubmit(words: string): void };

export default function SearchPage({ onSubmit }: Props) {
	const [words, setWords] = useState("");
	return (
		<Columns>
			<Keyboard
				value={words}
				name="Recherche"
				submitText="Rechercher"
				onChange={setWords}
				onSubmit={() => onSubmit(words)}
			/>
		</Columns>
	);
}
