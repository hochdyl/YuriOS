import { useState } from "react";
import { closePage } from "@/client/store/page";
import { Columns, Keyboard } from "@/client/ui";

type Props = { onSubmit(password: string): void };

export default function WifiPasswordPage({ onSubmit }: Props) {
	const [password, setPassword] = useState("");
	return (
		<Columns>
			<Keyboard
				value={password}
				name="Mot de passe"
				submitText="Se connecter"
				onChange={setPassword}
				onSubmit={() => {
					closePage();
					onSubmit(password);
				}}
			/>
		</Columns>
	);
}
