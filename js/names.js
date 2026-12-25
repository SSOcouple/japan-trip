export const MAX_NAMES = 20;

/**
 * 여러 줄로 적은 이름을 나눈다. 앞에 붙은 "1." "-" 같은 표시는 떼고, 링크는 같은 줄이나 이웃한 줄의 이름에 붙인다.
 * 이름 없이 링크만 있으면 loose 로 돌려준다.
 */
export function parseNames(text) {
  const items = [];
  let loose = '';
  for (const raw of String(text ?? '').split('\n')) {
    const link = raw.match(/https?:\/\/\S+/i)?.[0] ?? '';
    const name = raw.replace(/https?:\/\/\S+/gi, ' ').replace(/^\s*(?:[-•*·]|\d{1,2}[.)])\s+/, '').replace(/\s+/g, ' ').trim();
    if (name) {
      const had = items.find(x => x.name === name);
      if (had) had.link ||= link;
      else items.push({ name, link: link || loose });
      loose = '';
    } else if (link) {
      const last = items.at(-1);
      if (last && !last.link) last.link = link; else loose = link;
    }
  }
  return { items, loose };
}

/** 한 번에 몇 개씩만 나눠서 처리한다. */
export async function inTurn(list, size, work) {
  const queue = [...list];
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) await work(queue.shift());
  }));
}
