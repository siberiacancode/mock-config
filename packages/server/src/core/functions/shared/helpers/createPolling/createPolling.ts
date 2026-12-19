export const createPolling = <Item extends { time?: number }>(items: Item[]) => {
  let index = -1;
  let nextAt = 0;

  return (): Item | undefined => {
    if (!items.length) return;

    const now = performance.now();
    if (now >= nextAt) {
      index = (index + 1) % items.length;
      nextAt = now + (items[index].time ?? 0);
    }

    return items[index];
  };
};
