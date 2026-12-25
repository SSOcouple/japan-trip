export class StoreError extends Error {
  constructor(code) { super(code); this.code = code; }
}

/** 구글 시트에 저장된 장소 목록을 읽고 쓴다. */
export function createStore({ apiUrl, fetch, storage }) {
  const read = key => { try { return JSON.parse(storage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { storage.setItem(key, JSON.stringify(value)); } catch { /* 저장 공간이 없어도 계속 쓴다 */ } };

  async function call(options) {
    let res;
    try { res = await fetch(apiUrl, options); } catch { throw new StoreError('network'); }
    let data;
    try { data = await res.json(); } catch { throw new StoreError('response'); }
    if (!data.ok) throw new StoreError(data.error || 'response');
    return data;
  }

  // Content-Type을 지정하지 않아야 구글 스크립트가 다른 사이트의 요청을 받아준다.
  const post = body => call({ method: 'POST', body: JSON.stringify({ passcode: read('passcode') ?? '', ...body }) });

  return {
    get hasPasscode() { return Boolean(read('passcode')); },
    async list() {
      try {
        const { places } = await call({ method: 'GET' });
        write('places', places);
        return { places, stale: false };
      } catch (err) {
        const places = read('places');
        if (!places) throw err;
        return { places, stale: true };
      }
    },
    async signIn(passcode) {
      await post({ action: 'check', passcode });
      write('passcode', passcode);
    },
    signOut() { storage.removeItem('passcode'); },
    add: async place => (await post({ action: 'add', place })).place,
    update: async (id, place) => (await post({ action: 'update', id, place })).place,
    remove: async id => { await post({ action: 'delete', id }); },
    saveCoords: async (id, lat, lng) => { await post({ action: 'coords', id, lat, lng }); },
  };
}
