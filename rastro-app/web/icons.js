const paths = {
	down: "M6 9l6 6 6-6",
	compare: "M3 7h17m-5-5 5 5-5 5M21 17H4l5 5M4 17l5-5",
	spark:
		"M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9ZM19 2v6m-3-3h6m-2 12v4m-2-2h4",
	close: "M6 6l12 12M18 6 6 18",
	plus: "M12 5v14M5 12h14",
	minus: "M5 12h14",
	fit: "M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M9 12h6m-3-3v6",
	prev: "M5 5v14M19 5 8 12l11 7Z",
	next: "M19 5v14M5 5l11 7-11 7Z",
	play: "M7 4v16l13-8Z",
	pause: "M6 5h4v14H6zM15 5h4v14h-4z",
	arrow: "M4 12h16m-7-7 7 7-7 7",
	left: "M20 12H4m7 7-7-7 7-7",
	right: "M9 5l7 7-7 7",
	pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
	group:
		"M3 21v-3a6 6 0 0 1 12 0v3M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm4-3a4 4 0 0 1 0 7m0 3q5 1 4 7",
	trail:
		"M5 17V9q0-4 4-4h4m-3-3 3 3-3 3m9-1v8q0 4-4 4h-4m3-3-3 3 3 3M2 19a3 3 0 1 1 6 0 3 3 0 1 1-6 0ZM16 5a3 3 0 1 1 6 0 3 3 0 1 1-6 0Z",
	talk: "M5 4h14q3 0 3 3v9q0 3-3 3h-9l-6 3v-3q-2 0-2-3V7q0-3 3-3Zm2 5h10M7 14h5",
	dna: "M4 3c0 10 16 8 16 18M20 3C20 13 4 11 4 21M5 6h14M5 18h14",
	eye: "M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
	check: "M4 12l5 5L20 6",
	search: "M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z",
	flag: "M5 21V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0",
	download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
	book: "M12 6Q6 2 2 5v14q5-2 10 1 5-3 10-1V5q-4-3-10 1v14",
	lock: "M5 10h14v11H5Zm3 0V7a4 4 0 1 1 8 0v3m-4 4v3",
	time: "M12 6v6l4 2m5-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z",
};
export const icon = (name, size = 18) =>
	`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="${["play", "pause"].includes(name) ? "currentColor" : "none"}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] || paths.right}"/></svg>`;
