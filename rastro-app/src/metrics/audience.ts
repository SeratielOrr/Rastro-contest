export interface AudienceEvent {
  id: string;
  run: string;
  arm: string;
  seq: number;
  round: number;
  person: string;
  action: string;
  parent: string | null;
  reason: string;
  community: string;
}

export function measureAudience(events: readonly AudienceEvent[]): {
  impressions: number;
  unique_exposed: number;
  initial: number;
  first_social: number;
  cross_first: number;
  never_public: number;
} {
  const first = events[0];
  if (first === undefined) {
    return {
      impressions: 0,
      unique_exposed: 0,
      initial: 0,
      first_social: 0,
      cross_first: 0,
      never_public: 0,
    };
  }

  const expectedRun = first.run;
  const expectedArm = first.arm;

  // Acciones que hacen a una persona "pública" para never_public.
  const publicActions = new Set([
    "like",
    "dislike",
    "comment",
    "criticize",
    "ask",
    "defend",
    "reply",
    "share",
    "recommend",
  ]);

  // Publicaciones válidas como padre de una exposición social.
  const publicationActions = new Set([
    "comment",
    "criticize",
    "ask",
    "defend",
    "reply",
    "share",
    "recommend",
  ]);

  const eventsById = new Map<string, AudienceEvent>();
  const exposed = new Set<string>();
  const publicActors = new Set<string>();

  let impressions = 0;
  let uniqueExposed = 0;
  let initial = 0;
  let firstSocial = 0;
  let crossFirst = 0;
  let previousSeq: number | undefined;
  let previousRound: number | undefined;

  for (const event of events) {
    if (eventsById.has(event.id)) {
      throw new Error(`ID repetido: ${event.id}`);
    }

    if (event.run !== expectedRun || event.arm !== expectedArm) {
      throw new Error("Los eventos mezclan run o arm");
    }

    if (!Number.isSafeInteger(event.seq)) {
      throw new Error("seq debe ser un entero seguro");
    }
    if (previousSeq !== undefined && event.seq <= previousSeq) {
      throw new Error("seq debe crecer estrictamente");
    }
    previousSeq = event.seq;

    if (!Number.isSafeInteger(event.round)) {
      throw new Error("round debe ser un entero seguro");
    }
    if (previousRound !== undefined && event.round < previousRound) {
      throw new Error("round no puede decrecer");
    }
    previousRound = event.round;

    const parentEvent =
      event.parent === null ? undefined : eventsById.get(event.parent);

    if (event.parent !== null && parentEvent === undefined) {
      throw new Error(`El padre ${event.parent} no existe antes de ${event.id}`);
    }

    if (event.action !== "expose" && !exposed.has(event.person)) {
      throw new Error(`La persona ${event.person} actúa antes de ser expuesta`);
    }

    if (event.action === "expose") {
      if (event.reason !== "direct" && event.reason !== "social") {
        throw new Error(`Motivo de exposición inválido: ${event.reason}`);
      }

      if (event.reason === "direct") {
        if (event.parent !== null) {
          throw new Error("Una exposición directa no puede tener padre");
        }
      } else {
        if (event.parent === null) {
          throw new Error("Una exposición social necesita padre");
        }
        if (parentEvent === undefined) {
          throw new Error(`El padre ${event.parent} no existe antes de ${event.id}`);
        }
        if (!publicationActions.has(parentEvent.action)) {
          throw new Error("El padre social debe ser una publicación");
        }
        if (parentEvent.round >= event.round) {
          throw new Error("El padre social debe ser de una ronda anterior");
        }
      }

      impressions += 1;

      // Solo el primer expose define fuente, participantes y cruce.
      if (!exposed.has(event.person)) {
        exposed.add(event.person);
        uniqueExposed += 1;

        if (event.reason === "direct") {
          initial += 1;
        } else {
          firstSocial += 1;
          if (
            parentEvent !== undefined &&
            parentEvent.community !== event.community
          ) {
            crossFirst += 1;
          }
        }
      }
    } else if (publicActions.has(event.action)) {
      publicActors.add(event.person);
    }

    eventsById.set(event.id, event);
  }

  return {
    impressions,
    unique_exposed: uniqueExposed,
    initial,
    first_social: firstSocial,
    cross_first: crossFirst,
    never_public: uniqueExposed - publicActors.size,
  };
}
