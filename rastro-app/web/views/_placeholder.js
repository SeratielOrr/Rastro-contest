// Vista provisional: dice qué tarea construye la sala. La sustituye web/views/<name>.js.
import { ROOMS, s } from "/shell.js";

export function mount(root, ctx) {
	const room = ROOMS.find((r) => r.id === ctx.room);
	const name = room ? s(room.label) : ctx.room;
	root.innerHTML = `<section class="sh-placeholder" aria-labelledby="sh-ph-title">
 <h1 id="sh-ph-title"></h1>
 <p class="sh-ph-lead"></p>
 <p class="sh-ph-task"></p>
 <p class="sh-ph-run"></p>
</section>`;
	root.querySelector("h1").textContent = name;
	root.querySelector(".sh-ph-lead").textContent = s("This room is not built yet.");
	root.querySelector(".sh-ph-task").textContent =
		ctx.lang === "es" ? `La construye la tarea ${room?.task ?? "?"} (módulo web/views/${room?.view}.js).` : `Task ${room?.task ?? "?"} builds it (module web/views/${room?.view}.js).`;
	root.querySelector(".sh-ph-run").textContent = ctx.run
		? ctx.lang === "es"
			? `Corrida elegida: ${ctx.run}`
			: `Selected run: ${ctx.run}`
		: ctx.lang === "es"
			? "Sin corrida elegida: se usará el ejemplo incluido."
			: "No run selected: the built-in example will be used.";
}