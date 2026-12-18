export function threadFor(events, publicRows, selected, focus) {
	const received = new Set(
		events
			.filter(
				(e) =>
					e.person === selected &&
					e.action === "expose" &&
					e.reason === "social" &&
					e.parent,
			)
			.map((e) => e.parent),
	);
	const own = publicRows.filter((e) => e.person === selected);
	const anchor = publicRows.find(
		(e) => e.id === focus && (e.person === selected || received.has(e.id)),
	);
	const message =
		anchor ?? own.at(-1) ?? publicRows.filter((e) => received.has(e.id)).at(-1);
	return {
		focus: message?.id ?? null,
		thread: message
			? publicRows.filter((e) => e.thread === message.thread)
			: [],
	};
}
export function guidedTitle(person, events, focus) {
	const last = events.filter((e) => e.person === person.id).at(-1);
	const picked = events.find((e) => e.id === focus && e.person === person.id);
	const item = picked ?? last;
	const verb = {
		comment: "comenta",
		share: "comparte",
		reply: "responde",
		observe: "observa",
		leave: "se retira",
		ignore: "pasa de largo",
		shift: "cambia de postura",
		read: "lee",
		expose: "recibe el mensaje",
	};
	return (
		person.alias +
		(item ? " " + (verb[item.action] ?? "participa") : " · Sin actividad")
	);
}
