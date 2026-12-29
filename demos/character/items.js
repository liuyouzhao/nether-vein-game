// Items. Every item is unique and can change, so it carries all of its own data. A
// template is only used to make an item. Afterwards the item does not depend on it.
//
// An item:
//   id, name, category, weight, count
//   look          { art, tint }  which sheets show it, and in which colour
//   equipment     { slots, layer, hide_lower_layers, modifiers }
//   weapon        { minDamage, maxDamage, damageWeights, speedWeights, interval,
//                   penetration, reach, ranged }
//   consumable    { effects }
//   scroll        { skillId }
//   enchantments  [{ name, modifiers }]
// equipment, weapon, consumable and scroll are optional. A new kind of item gets a new
// optional part, and the other items stay as they are.
((NV) => {
  // Works in every browser page, also in one that was opened from a file.
  function newId(kind) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return kind + "-" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  const makeItem = (template) => ({ count: 1, enchantments: [], ...structuredClone(template), id: newId("item") });
  const enchant = (item, { name, modifiers }) => item.enchantments.push({ name, modifiers: { ...modifiers } });
  const weightOf = (item) => item.weight * item.count;
  // Everything an item changes while it is worn.
  const modifiersOf = (item) => [item.equipment?.modifiers ?? {}, ...item.enchantments.map((e) => e.modifiers)];

  // All items that exist, by their id. Characters and Parties only keep the ids, so an
  // item that changes is changed everywhere.
  class ItemCollection {
    #items = new Map();
    add(item) {
      if (this.#items.has(item.id)) throw new Error("This item already exists: " + item.name);
      this.#items.set(item.id, item);
      return item;
    }
    has(id) {
      return this.#items.has(id);
    }
    get(id) {
      const item = this.#items.get(id);
      if (!item) throw new Error("Unknown item: " + id);
      return item;
    }
    remove(id) {
      this.#items.delete(id);
    }
  }

  Object.assign(NV, { newId, makeItem, enchant, weightOf, modifiersOf, ItemCollection });
})((globalThis.NV ??= {}));
