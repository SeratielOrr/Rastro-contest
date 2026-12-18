// C17 · Medición en el navegador. Se activa con ?medir y escribe el resultado en el DOM.
export async function measure(api) {
	const out = { cases: [] };
	const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
	const frames = async (n, step) => {
		const times = [];
		for (let i = 0; i < n; i++) {
			step(i);
			const t = performance.now();
			api.render();
			times.push(performance.now() - t);
			await sleep(0);
		}
		times.sort((a, b) => a - b);
		return {
			n,
			p50: +times[Math.floor(n * 0.5)].toFixed(2),
			p95: +times[Math.floor(n * 0.95)].toFixed(2),
			max: +times.at(-1).toFixed(2),
		};
	};
	for (const key of api.cases()) {
		const t0 = performance.now();
		await api.open(key);
		const firstView = performance.now() - t0;
		const pop = api.population();
		const entry = { key, population: pop, firstViewMs: Math.round(firstView) };
		api.fitCity();
		entry.city = await frames(30, (i) => api.pan(i % 2 ? 8 : -8, 0));
		entry.cityStats = api.stats();
		await api.zoomTo(2.8);
		await sleep(400);
		entry.house = await frames(30, (i) => api.pan(i % 2 ? 6 : -6, 3));
		entry.houseStats = api.stats();
		entry.offscreenDrawn = api.offscreenCheck();
		out.cases.push(entry);
	}
	if (performance.memory) out.heapMB = +(performance.memory.usedJSHeapSize / 1e6).toFixed(1);
	return out;
}