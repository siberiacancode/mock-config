export const createPolling = <Item extends { time?: number }>(items: Item[]) => {
  let index = 0;
  let waiting = false;

  const advance = () => {
    index = (index + 1) % items.length;
    waiting = false;
  };

  return (): Item | undefined => {
    const item = items[index];

    if (!item || waiting) {
      return item;
    }

    if (item.time) {
      waiting = true;
      setTimeout(advance, item.time);
    } else {
      advance();
    }

    return item;
  };
};
