// Save Store. The only place that knows how characters and Parties are saved. To change
// the format, change this file. To save somewhere else, give it other files.
//
//   characters/<id>.json   { version, character, items }
//   parties/<id>.json      { version, party, items }
// items are the items that this character or this stash owns.
((NV) => {
  const { Character, Party, Roster } = NV;
  const VERSION = 1;

  // Files in the storage of the browser. Another kind of files needs the same functions.
  class BrowserFiles {
    #root = "nether-vein/";
    list(folder) {
      return Object.keys(localStorage).filter((key) => key.startsWith(this.#root + folder)).map((key) => key.slice(this.#root.length));
    }
    read(path) {
      return localStorage.getItem(this.#root + path);
    }
    write(path, text) {
      localStorage.setItem(this.#root + path, text);
    }
    remove(path) {
      localStorage.removeItem(this.#root + path);
    }
  }

  const write = (content) => JSON.stringify({ version: VERSION, ...content }, null, 2);
  function read(text) {
    const content = JSON.parse(text);
    if (content.version !== VERSION) throw new Error(`This save has version ${content.version}, but the game reads version ${VERSION}`);
    return content;
  }
  const pick = (items, ids) => ids.map((id) => items.get(id));

  class SaveStore {
    constructor(files = new BrowserFiles()) {
      this.files = files;
    }

    characterText(character, items) {
      return write({ character: character.toData(), items: pick(items, character.ownedIds()) });
    }
    partyText(party, items) {
      return write({ party: party.toData(), items: pick(items, party.stash.itemIds) });
    }

    // Everything is turned into text first, so a mistake there changes no file.
    save({ characters, parties, items }) {
      const texts = new Map();
      for (const c of characters.values()) texts.set(`characters/${c.id}.json`, this.characterText(c, items));
      for (const p of parties.values()) texts.set(`parties/${p.id}.json`, this.partyText(p, items));
      for (const [path, text] of texts) this.files.write(path, text);
      for (const path of this.#all()) if (!texts.has(path)) this.files.remove(path);
    }
    load() {
      const roster = new Roster();
      for (const path of this.files.list("characters/")) {
        const { character, items } = read(this.files.read(path));
        roster.characters.set(character.id, new Character(character));
        items.forEach((item) => roster.items.add(item));
      }
      for (const path of this.files.list("parties/")) {
        const { party, items } = read(this.files.read(path));
        roster.addParty(new Party(party));
        items.forEach((item) => roster.items.add(item));
      }
      return roster;
    }
    // Adds a character from the text of its file. It gets a new Party.
    importCharacter(text, roster) {
      const { character: data, items } = read(text), character = new Character(data), ids = items.map((item) => item.id);
      if (roster.characters.has(character.id)) throw new Error(character.profile.name + " is already here");
      for (const id of character.ownedIds()) if (!ids.includes(id)) throw new Error("An item is missing in this file: " + id);
      for (const item of items) if (roster.items.has(item.id)) throw new Error("Somebody already owns this item: " + item.name);
      items.forEach((item) => roster.items.add(item));
      return roster.addCharacter(character);
    }
    #all() {
      return [...this.files.list("characters/"), ...this.files.list("parties/")];
    }
  }

  Object.assign(NV, { SaveStore });
})((globalThis.NV ??= {}));
