const BRANCH = /(점|店|본관|별관|本館|別館|組|branch|store|shop)$/i;
const BARE = /^(점|店|支店|branch|store|shop)$/i; // "Hiroo Branch"처럼 지점 이름이 앞 낱말에 있는 경우
const tokens = name => String(name ?? '').normalize('NFKC').trim().split(/\s+/).filter(Boolean);
const norm = brand => tokens(brand).join(' ').toLowerCase();

/** "이치란 도톤보리점" -> "이치란" */
export function guessBrand(name) {
  const t = tokens(name);
  while (t.length > 1 && BRANCH.test(t.at(-1))) {
    if (BARE.test(t.pop()) && t.length > 1) t.pop();
  }
  return t.join(' ');
}

function sameBrand(a, b) {
  const [x, y] = [norm(a), norm(b)];
  if (!x || !y) return false;
  return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ');
}

/** 같은 도시에 이미 있는 같은 프랜차이즈를 찾는다. */
export function findSameBrand(places, { city, brand, exceptId }) {
  return places.find(p => p.city === city && p.id !== exceptId && sameBrand(p.brand, brand));
}

/** 이름에 지점 표시가 있거나, 검색 결과에 같은 이름으로 시작하는 가게가 또 있으면 프랜차이즈로 본다. */
export function looksLikeChain(candidates, index) {
  const t = tokens(candidates[index]?.name);
  if (!t.length) return false;
  if (t.length > 1 && BRANCH.test(t.at(-1))) return true;
  return candidates.some((c, i) => i !== index && t.length > 1 && tokens(c.name)[0] === t[0] && tokens(c.name).length > 1);
}
