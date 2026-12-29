// Character. Everything about one person or monster: who they are, what they can do and
// what they own. It knows nothing about the map, about drawing or about files.
//
// Followers, enemies and NPCs are Characters too. A monster has a model and no
// appearance.
((NV) => {
  const { SLOTS, HAIRSTYLES, BEARDS, sumModifiers, deriveStats, modifiersOf, weightOf, newId } = NV;

  const ATTRIBUTES = ["strength", "dexterity", "intelligence"];
  const MAX_LEVEL = 60, POINTS_PER_LEVEL = 3;

  // The choices for the appearance.
  const LOOKS = {
    builds: { male: { standard: "Standard", slim: "Slim", strong: "Strong" }, female: { standard: "Standard", athletic: "Athletic", powerful: "Powerful" } },
    faces: { "face-1": "Face 1", "face-2": "Face 2", "face-3": "Face 3", "face-4": "Face 4" },
    skinColors: { pale: "#f3d9c4", fair: "#f0c8a2", light: "#e8b991", olive: "#d3a277", tan: "#c98f67", brown: "#96603f", "dark-brown": "#6b432e", deep: "#4a2f23" },
    hairColors: { black: "#1f1b1d", "dark-brown": "#3b271d", brown: "#5b3a26", auburn: "#7d3b22", red: "#b5572f", blond: "#c9a05c", grey: "#8b8783", white: "#d9d5cf" },
  };
  // The rest of the appearance never changes.
  const CHANGEABLE = ["hairstyle", "hairColor", "beard"];

  // hairstyle and beard can be null.
  function checkAppearance(gender, look) {
    const known = {
      build: look.build in LOOKS.builds[gender],
      face: look.face in LOOKS.faces,
      skinColor: look.skinColor in LOOKS.skinColors,
      hairstyle: look.hairstyle === null || look.hairstyle in HAIRSTYLES[gender],
      hairColor: look.hairColor in LOOKS.hairColors,
      beard: look.beard === null || (gender === "male" && look.beard in BEARDS),
    };
    for (const key in known) if (!known[key]) throw new Error(`Not possible for this character: ${key} ${look[key]}`);
    return Object.freeze({ ...look });
  }

  class Character {
    // data is what toData() gives. Everything but the profile can be left out.
    constructor(data) {
      const { id = newId("character"), type = "nonPlayable", profile, appearance = null, model = null, death = null } = structuredClone(data);
      const { progression, attributes, skills = [], equipments, inventory, history } = structuredClone(data);
      this.id = id;
      this.type = type; // "playable" or "nonPlayable"
      this.profile = Object.freeze(profile); // { name, gender, background }
      this.appearance = appearance && checkAppearance(profile.gender, appearance);
      this.model = model;
      this.progression = { level: 1, experience: 0, unspentPoints: 0, ...progression };
      this.attributes = { strength: 1, dexterity: 1, intelligence: 1, ...attributes };
      this.skills = skills; // Skill ids. Two levels of a spell are two different skills.
      this.equipments = equipments ?? Object.fromEntries(Object.keys(SLOTS).map((slot) => [slot, {}])); // equipments[slot][layer] = item id
      this.inventory = { itemIds: [], gold: 0, ...inventory };
      this.history = { counters: {}, bossKills: {}, achievements: [], playTime: 0, ...history };
      this.death = death; // { gameId, depth, time, body }. body is "lying" or "buried".
      // Never saved. It starts again with every game.
      this.state = { hp: 0, mp: 0, sp: 0, buffs: [] };
    }
    toData() {
      const { state, ...data } = this;
      return structuredClone(data);
    }

    get alive() {
      return !this.death;
    }

    // ---- Appearance ----
    changeAppearance(changes) {
      for (const key in changes) if (!CHANGEABLE.includes(key)) throw new Error("This never changes: " + key);
      this.appearance = checkAppearance(this.profile.gender, { ...this.appearance, ...changes });
    }

    // ---- Progression ----
    // experienceToNext(level) is part of the game rules, not of the character.
    gainExperience(amount, experienceToNext) {
      const p = this.progression;
      p.experience += amount;
      while (p.level < MAX_LEVEL && p.experience >= experienceToNext(p.level)) {
        p.experience -= experienceToNext(p.level);
        p.level++;
        p.unspentPoints += POINTS_PER_LEVEL;
      }
      if (p.level === MAX_LEVEL) p.experience = 0;
    }
    spendPoint(attribute) {
      if (!ATTRIBUTES.includes(attribute)) throw new Error("Unknown attribute: " + attribute);
      if (this.progression.unspentPoints < 1) throw new Error("There are no points to spend");
      this.progression.unspentPoints--;
      this.attributes[attribute]++;
    }
    learn(skillId) {
      if (this.skills.includes(skillId)) throw new Error(this.profile.name + " already knows this skill");
      this.skills.push(skillId);
    }

    // ---- Items ----
    wornIds() {
      return Object.values(this.equipments).flatMap((layers) => Object.values(layers));
    }
    ownedIds() {
      return [...this.wornIds(), ...this.inventory.itemIds];
    }
    // From the inventory to a slot. What was there goes back to the inventory.
    equip(item, slot) {
      const at = this.inventory.itemIds.indexOf(item.id);
      if (at < 0) throw new Error("This item is not in the inventory: " + item.name);
      if (!item.equipment?.slots.includes(slot)) throw new Error(`${item.name} does not fit the slot ${slot}`);
      const layers = this.equipments[slot], { layer } = item.equipment;
      this.inventory.itemIds.splice(at, 1, ...(layers[layer] ? [layers[layer]] : []));
      layers[layer] = item.id;
    }
    unequip(slot, layer) {
      const id = this.equipments[slot][layer];
      if (!id) throw new Error("Nothing is worn there");
      delete this.equipments[slot][layer];
      this.inventory.itemIds.push(id);
    }
    // Takes an item away from this character, worn or not.
    release(id) {
      for (const layers of Object.values(this.equipments)) for (const layer in layers) if (layers[layer] === id) delete layers[layer];
      this.inventory.itemIds = this.inventory.itemIds.filter((other) => other !== id);
    }
    // Takes everything away: { itemIds, gold }.
    releaseAll() {
      const all = { itemIds: this.ownedIds(), gold: this.inventory.gold };
      for (const slot in this.equipments) this.equipments[slot] = {};
      this.inventory = { itemIds: [], gold: 0 };
      return all;
    }
    receive({ itemIds = [], gold = 0 }) {
      this.inventory.itemIds.push(...itemIds);
      this.inventory.gold += gold;
    }

    // ---- State ----
    // The External Attributes with the weapon of one hand. unarmed is the weapon of an
    // empty hand.
    stats(items, unarmed, hand = "mainHand") {
      const worn = this.wornIds().map((id) => items.get(id)), held = this.equipments[hand].held;
      const bonus = sumModifiers([...worn.flatMap(modifiersOf), ...this.state.buffs.map((b) => b.modifiers)]);
      const weight = this.ownedIds().reduce((sum, id) => sum + weightOf(items.get(id)), 0);
      return deriveStats(this.attributes, (held && items.get(held).weapon) || unarmed, bonus, weight);
    }
    // At the start of a game: no buffs, and everything is full.
    resetState(items, unarmed) {
      this.state = { hp: 0, mp: 0, sp: 0, buffs: [] };
      const { maxHp: hp, maxMp: mp, maxSp: sp } = this.stats(items, unarmed);
      Object.assign(this.state, { hp, mp, sp });
    }
    // After a change of attributes, items or buffs. It never fills anything up.
    limitState(items, unarmed) {
      const { maxHp, maxMp, maxSp } = this.stats(items, unarmed), s = this.state;
      Object.assign(s, { hp: Math.min(s.hp, maxHp), mp: Math.min(s.mp, maxMp), sp: Math.min(s.sp, maxSp) });
    }
    // The same buff again replaces the old one.
    addBuff({ id, modifiers, remainingTime }) {
      this.state.buffs = [...this.state.buffs.filter((b) => b.id !== id), { id, modifiers: { ...modifiers }, remainingTime }];
    }
    // True when a buff ended.
    tickBuffs(dt) {
      const before = this.state.buffs.length;
      for (const buff of this.state.buffs) buff.remainingTime -= dt;
      this.state.buffs = this.state.buffs.filter((b) => b.remainingTime > 0);
      return this.state.buffs.length < before;
    }

    // ---- History ----
    count(name, amount = 1) {
      this.history.counters[name] = (this.history.counters[name] ?? 0) + amount;
    }
    countBossKill(bossId) {
      this.history.bossKills[bossId] = (this.history.bossKills[bossId] ?? 0) + 1;
    }
  }

  Object.assign(NV, { Character, ATTRIBUTES, LOOKS, MAX_LEVEL });
})((globalThis.NV ??= {}));
