export function pulse(events, round) {
  const posts = new Set(["comment", "reply", "criticize", "ask", "defend", "share", "recommend"]);
  const exposed = new Set();
  const first = new Map();
  const direct = new Set();
  const published = new Set();
  const reacted = new Set();
  const attendedSet = new Set();
  const valued = new Set();
  const reviewed = new Set();
  const threads = new Set();
  let impressions = 0;
  let messages = 0;

  for (const e of events) {
    if (e.round > round) continue;
    const person = e.person;

    if (e.action === "expose") {
      impressions++;
      exposed.add(person);
      if (!first.has(person)) {
        first.set(person, { id: e.id, reason: e.reason });
        if (e.reason === "direct") direct.add(person);
      }
    } else if (e.action === "read") {
      const f = first.get(person);
      if (f && e.parent === f.id) attendedSet.add(person);
      if (e.stage === "value") valued.add(person);
    } else if (e.action === "shift") {
      reviewed.add(person);
    } else if (posts.has(e.action)) {
      messages++;
      published.add(person);
      if (e.thread !== null && e.thread !== undefined) threads.add(e.thread);
    } else if (e.action === "like" || e.action === "dislike") {
      reacted.add(person);
    }
  }

  let initial = 0;
  let social = 0;
  for (const f of first.values()) {
    if (f.reason === "direct") initial++;
    else if (f.reason === "social") social++;
  }

  let silent = 0;
  for (const person of exposed) {
    if (!published.has(person) && !reacted.has(person)) silent++;
  }

  let value = 0;
  for (const person of direct) {
    if (valued.has(person)) value++;
  }

  return {
    unique: exposed.size,
    initial,
    social,
    impressions,
    attended: attendedSet.size,
    silent,
    authors: published.size,
    messages,
    threads: threads.size,
    value,
    reviews: reviewed.size
  };
}