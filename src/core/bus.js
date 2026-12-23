// Things that happen, for anyone who cares.
export class Bus {
  #on = new Map();
  on(type, fn) { (this.#on.get(type) ?? this.#on.set(type, new Set()).get(type)).add(fn); return () => this.#on.get(type).delete(fn); }
  once(type, fn) { const off = this.on(type, (d) => { off(); fn(d); }); return off; }
  emit(type, data = {}) {
    for (const key of [type, '*']) for (const fn of this.#on.get(key) ?? []) { try { fn(data, type); } catch (e) { console.error(`listener for "${type}"`, e); } }
  }
}
