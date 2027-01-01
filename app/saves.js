// Saves as files a person can read: one per restaurant, and the last five of each kept.
// The page speaks in keys and text, as it does to a browser; this sorts them into files.
const fs = require('fs'), path = require('path');
const KEY = /^one-street-3d(?:-([23]))?:(.+)$/;
const KEEP = 5;

function open(folder) {
  const old = path.join(folder, 'earlier');
  fs.mkdirSync(old, { recursive: true });
  const files = { settings: {} };
  const at = name => path.join(folder, name + '.json');
  const read = file => { const o = JSON.parse(fs.readFileSync(file, 'utf8')); if (!o || typeof o !== 'object' || Array.isArray(o)) throw Error('not a save'); return o; };
  const earlier = name => fs.readdirSync(old).filter(f => f.startsWith(name + ' ')).sort().reverse();

  function spare(name) {
    const text = fs.readFileSync(at(name)), last = earlier(name)[0];
    if (last && text.equals(fs.readFileSync(path.join(old, last)))) return;
    fs.writeFileSync(path.join(old, `${name} ${new Date().toISOString().replace(/[:.]/g, '-')}.json`), text);
    for (const f of earlier(name).slice(KEEP)) fs.unlinkSync(path.join(old, f));
  }

  for (const name of ['restaurant-1', 'restaurant-2', 'restaurant-3', 'settings']) {
    files[name] = {};
    if (!fs.existsSync(at(name))) continue;
    try {
      files[name] = read(at(name));
      if (name === 'settings') continue;
      // What it was when the game was started, and again when it is closed, so a bad evening or a bad file is not the end of it.
      spare(name);
    } catch {
      // Keep the file that cannot be read, and go back to the newest one that can.
      fs.renameSync(at(name), path.join(folder, `${name} unreadable ${Date.now()}.json`));
      for (const f of earlier(name)) try { files[name] = read(path.join(old, f)); write(name); break; } catch {}
    }
  }
  function write(name) {                                    // whole or not at all: a crash cannot leave half a file
    const temp = at(name) + '.new', f = fs.openSync(temp, 'w');
    try { fs.writeSync(f, JSON.stringify(files[name], null, 1)); fs.fsyncSync(f); } finally { fs.closeSync(f); }
    fs.renameSync(temp, at(name));
  }
  const place = key => { const m = KEY.exec(key); return m ? ['restaurant-' + (m[1] || 1), m[2]] : ['settings', key]; };
  return {
    folder,
    all() {
      const out = {};
      for (const name in files) for (const k in files[name]) {
        const n = name.split('-')[1];
        out[n ? `one-street-3d${n === '1' ? '' : '-' + n}:${k}` : k] = JSON.stringify(files[name][k]);
      }
      return out;
    },
    set(key, text) { const [name, k] = place(key); files[name][k] = JSON.parse(text); write(name); },
    spares() { for (const name in files) if (name !== 'settings' && fs.existsSync(at(name))) spare(name); },
    remove(key) {
      const [name, k] = place(key);
      if (!(k in files[name])) return;
      delete files[name][k];
      if (Object.keys(files[name]).length || name === 'settings') write(name); else fs.rmSync(at(name), { force: true });
    }
  };
}
module.exports = { open };
