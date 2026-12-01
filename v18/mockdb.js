// мок базы страницы для тестов: хранилище в sessionStorage, живые подписки
(() => {
  const MODE = window.__MOCK_MODE || sessionStorage.getItem('mockmode') || 'rw';
  const load = () => { try { return JSON.parse(sessionStorage.getItem('mockdb') || '{}'); } catch (e) { return {}; } };
  let S = load();
  const persist = () => sessionStorage.setItem('mockdb', JSON.stringify(S));
  const docL = {}, colL = {};
  let n = 0;
  const snapDoc = p => ({ id: p.split('/').pop(), exists: p in S, data: () => (p in S ? JSON.parse(JSON.stringify(S[p])) : undefined), metadata: { fromCache: false, hasPendingWrites: false } });
  const kids = c => Object.keys(S).filter(p => p.startsWith(c + '/') && !p.slice(c.length + 1).includes('/')).sort();
  const snapCol = c => { const docs = kids(c).map(snapDoc); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } }; };
  const fire = p => {
    (docL[p] || []).forEach(f => setTimeout(() => f(snapDoc(p)), 0));
    const c = p.split('/').slice(0, -1).join('/');
    (colL[c] || []).forEach(f => setTimeout(() => f(snapCol(c)), 0));
  };
  const seg = p => p.split('/').length;
  const reject = () => Promise.reject({ code: 'invalid_argument', message: 'write below minimum level' });
  const docRef = p => {
    if (seg(p) % 2) throw new TypeError('odd segments for doc: ' + p);
    return { id: p.split('/').pop(), path: p,
      get: async () => snapDoc(p),
      set: async d => { if (MODE === 'ro') return reject(); window.__writes = (window.__writes || 0) + 1; S[p] = JSON.parse(JSON.stringify(d)); persist(); fire(p); },
      update: async d => { if (MODE === 'ro') return reject(); S[p] = Object.assign({}, S[p], d); persist(); fire(p); },
      delete: async () => { if (MODE === 'ro') return reject(); delete S[p]; persist(); fire(p); },
      onSnapshot: (next, err) => { (docL[p] = docL[p] || []).push(next); setTimeout(() => next(snapDoc(p)), 5); return () => { docL[p] = docL[p].filter(f => f !== next); }; },
      collection: c => colRef(p + '/' + c) };
  };
  const colRef = c => {
    if (!(seg(c) % 2)) throw new TypeError('even segments for collection: ' + c);
    return { path: c,
      doc: id => docRef(c + '/' + (id || ('m' + Date.now().toString(36) + (n++)))),
      add: async d => { const r = docRef(c + '/m' + Date.now().toString(36) + (n++)); await r.set(d); return r; },
      onSnapshot: (next, err) => { (colL[c] = colL[c] || []).push(next); window.__colSubs = (window.__colSubs || 0) + 1; setTimeout(() => next(snapCol(c)), 5); return () => { colL[c] = colL[c].filter(f => f !== next); }; },
      get: async () => snapCol(c) };
  };
  const db = { doc: docRef, collection: colRef };
  const user = { can: async k => (MODE === 'ro-known' ? false : MODE === 'ro' ? null : true), isOwner: async () => MODE === 'rw', canEdit: async () => MODE === 'rw', id: async () => 'u1' };
  const downloads = { save: async ({ filename, data }) => { window.__saved = { filename, data }; } };
  window.claude = { use: async k => (k === 'db' ? db : k === 'user' ? user : k === 'downloads' ? downloads : null) };
})();
