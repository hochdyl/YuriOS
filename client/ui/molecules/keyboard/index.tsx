import { clsx } from "clsx";
import { useLayoutEffect, useRef, useState } from "react";
import { useBackgroundLight } from "@/client/lib/page-context";
import { playSound } from "@/client/lib/sounds";
import { Box } from "@/client/ui/atoms/box";
import { Focusable } from "@/client/ui/atoms/focusable";
import { Rise } from "@/client/ui/atoms/rise";
import erase from "@/client/ui/icons/erase.svg";
import shift from "@/client/ui/icons/shift.svg";
import styles from "@/client/ui/molecules/keyboard/index.module.css";

const LETTERS = ["azertyuiop-", "qsdfghjklm_", "wxcvbn.@!?"];
const SYMBOLS = ["!\"#$%&'()*+", ",-./:;<=>?@", "[\\]^_`{|}~"];

type Key = {
	name: string;
	icon?: string;
	className?: string;
	on?: boolean;
	disabled?: boolean;
	onPress(): void;
};

type Props = {
	name: string;
	value: string;
	submitText: string;
	onChange(value: string): void;
	onSubmit(): void;
};

export function Keyboard({
	name,
	value,
	submitText,
	onChange,
	onSubmit,
}: Props) {
	const field = useRef<HTMLInputElement>(null);
	const [upper, setUpper] = useState(false);
	const [symbols, setSymbols] = useState(false);
	const [selected, select] = useState("1 0");
	useLayoutEffect(() => {
		if (selected === name) field.current?.focus();
	});

	const eraseKey: Key = {
		name: "Effacer",
		icon: erase,
		onPress: () => onChange(value.slice(0, -1)),
	};
	const getKeys = (characters: string): Key[] =>
		[...(upper ? characters.toUpperCase() : characters)].map((name) => ({
			name,
			onPress: () => onChange(value + name),
		}));
	const [first, second, third] = symbols ? SYMBOLS : LETTERS;
	const rows = [
		[...getKeys("1234567890"), eraseKey],
		getKeys(first),
		getKeys(second),
		[
			{
				name: "Majuscules",
				icon: shift,
				on: upper && !symbols,
				disabled: symbols,
				onPress: () => setUpper(!upper),
			},
			...getKeys(third),
		],
		[
			{
				name: symbols ? "abc" : "#+=",
				className: styles.symbols,
				onPress: () => setSymbols(!symbols),
			},
			{
				name: "Espace",
				className: styles.space,
				onPress: () => onChange(`${value} `),
			},
			{
				name: submitText,
				className: styles.submit,
				disabled: !value,
				onPress: onSubmit,
			},
		],
	].map((keys, y) => ({ y, keys }));
	const light = useBackgroundLight();

	return (
		<form
			className={styles.keyboard}
			onKeyDown={(event) => {
				if (event.key === "Erase") return pressKey(eraseKey);
				const isTyping =
					event.key.length === 1 || ["Backspace", "Dead"].includes(event.key);
				if (!isTyping) return;
				event.stopPropagation();
				field.current?.focus();
			}}
		>
			<Rise start={0.2}>
				<Box
					ref={selected === name ? light : undefined}
					className={styles.field}
					selected={selected === name}
				>
					<input
						ref={field}
						className={styles.input}
						placeholder={name}
						value={value}
						spellCheck={false}
						onChange={({ target }) => onChange(target.value)}
						onFocus={() => select(name)}
						onClick={() => value && onSubmit()}
					/>
				</Box>
			</Rise>
			{rows.map(({ y, keys }) => (
				<Rise key={y} className={styles.row} start={0.23 + 0.03 * y}>
					{keys.map((key, x) => {
						const id = `${y} ${x}`;
						const isSelected = id === selected;
						return (
							<Focusable
								key={id}
								className={key.className}
								selected={isSelected}
								onSelect={() => select(id)}
								onPress={() => pressKey(key)}
							>
								<Box
									ref={isSelected ? light : undefined}
									className={clsx(
										styles.key,
										key.name.length > 3 && styles.long,
										key.on && styles.on,
										key.disabled && styles.disabled,
										isSelected && styles.selected,
									)}
									selected={isSelected}
								>
									<div className={styles.name}>
										{key.icon ? (
											<img src={key.icon} alt={key.name} />
										) : (
											key.name
										)}
									</div>
								</Box>
							</Focusable>
						);
					})}
				</Rise>
			))}
		</form>
	);
}

function pressKey({ disabled, onPress }: Key): void {
	if (disabled) return;
	playSound("press");
	onPress();
}
