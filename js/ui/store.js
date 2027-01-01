/*
 * Where a career is kept. Browsers give every address one small shared box (localStorage, 5 MB in Safari), and other games
 * on the same address can fill it. So careers go into the browser's database, which has far more room, and the small box
 * is only used when there is no database.
 * A copy in the small box is always the newest one: it is removed as soon as the database has the same or something newer.
 */
(function (MMA) {
  const NAME = 'text-mma', SHELF = 'saves', turn = {};
  let opening = null;
  const small = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { localStorage.setItem(k, v); }, del(k) { try { localStorage.removeItem(k); } catch (e) { /* nothing there */ } } };

  function open() {
    return opening = opening || new Promise((yes, no) => {
      const late = setTimeout(() => no(new Error('the database does not answer')), 5000), q = indexedDB.open(NAME, 1);
      q.onupgradeneeded = () => q.result.createObjectStore(SHELF);
      q.onerror = () => { clearTimeout(late); no(q.error); };
      q.onsuccess = () => { clearTimeout(late); const db = q.result; db.onclose = () => { opening = null; }; db.onversionchange = () => { db.close(); opening = null; }; yes(db); };
    }).catch(e => { opening = null; throw e; });
  }
  /* One step in the database. A phone may have dropped the connection in the meantime, so it gets a second try. */
  async function ask(mode, step, still = () => true) {
    for (let n = 0; ; n++) {
      try {
        const db = await open();
        return await new Promise((yes, no) => { const t = db.transaction(SHELF, mode), q = step(t.objectStore(SHELF)); t.oncomplete = () => yes(q.result); t.onabort = t.onerror = () => no(t.error || q.error); if (mode === 'readwrite' && t.commit) t.commit(); });
      } catch (e) { opening = null; if (n || !still()) throw e; }
    }
  }

  MMA.Store = {
    async get(key) {
      const near = small.get(key);
      if (near == null) { try { return (await ask('readonly', s => s.get(key))) ?? null; } catch (e) { return null; } }
      /* from an older version of the game, or from a day without the database: move it, and only let go once it has arrived */
      try { await ask('readwrite', s => s.put(near, key)); if (await ask('readonly', s => s.get(key)) === near && small.get(key) === near) small.del(key); } catch (e) { /* it stays where it is */ }
      return near;
    },
    /* Gives true once it is safely kept. Of two saves in a row, the later one counts. */
    async set(key, text) {
      const mine = turn[key] = (turn[key] || 0) + 1, last = () => turn[key] === mine;
      try { await ask('readwrite', s => s.put(text, key), last); if (last()) small.del(key); return true; }
      catch (e) { if (!last()) return true; try { small.set(key, text); return true; } catch (e2) { return false; } }
    },
    async del(key) { turn[key] = (turn[key] || 0) + 1; small.del(key); try { await ask('readwrite', s => s.delete(key)); } catch (e) { /* there is no database */ } }
  };
})(globalThis.MMA = globalThis.MMA || {});
