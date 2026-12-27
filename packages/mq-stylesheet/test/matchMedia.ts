type Screen = { width: number; dark: boolean };

export function installMatchMedia(initial: Screen) {
  let current = initial;
  const lists: { update: () => void }[] = [];

  function matches(query: string): boolean {
    return query.split(" and ").every((feature) => {
      const width = /^\((min|max)-width: (\d+)px\)$/.exec(feature);

      if (width !== null) {
        return width[1] === "min" ? current.width >= Number(width[2]) : current.width <= Number(width[2]);
      }

      if (feature.startsWith("(prefers-color-scheme")) {
        return feature === `(prefers-color-scheme: ${current.dark ? "dark" : "light"})`;
      }

      throw new Error(`matchMedia stand-in cannot answer ${feature}`);
    });
  }

  window.matchMedia = (query: string) => {
    const target = new EventTarget();
    let last = matches(query);

    lists.push({
      update: () => {
        if (matches(query) !== last) {
          last = matches(query);
          target.dispatchEvent(new Event("change"));
        }
      },
    });

    Object.defineProperties(target, { matches: { get: () => matches(query) }, media: { value: query } });

    return target as MediaQueryList;
  };

  return {
    change: (next: Partial<Screen>) => {
      current = { ...current, ...next };
      lists.forEach((list) => list.update());
    },
  };
}
