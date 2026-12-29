// Trial data for the Character Viewer. None of these values are final game design.
((NV) => {
  const { EQUIPMENT, HAIRSTYLES, Character, makeItem, enchant } = NV;

  const BACKGROUNDS = { farmer: "Farmer", miner: "Miner", apprentice: "Apprentice", pickpocket: "Pickpocket", brawler: "Brawler" };
  // Every background starts with the same values for now.
  const START_ATTRIBUTES = { strength: 10, dexterity: 10, intelligence: 10 };
  const experienceToNext = (level) => 100 * level;

  const SKILLS = {
    "fireball-1": "Fireball (Level 1)",
    "fireball-2": "Fireball (Level 2)",
    "blizzard-1": "Blizzard (Level 1)",
    "blizzard-2": "Blizzard (Level 2)",
    "lightning-bolt-1": "Lightning Bolt (Level 1)",
    "whirlwind-1": "Whirlwind (Level 1)",
  };

  const weights = (strength, dexterity, intelligence) => ({ strength, dexterity, intelligence });
  const UNARMED = { minDamage: 1, maxDamage: 3, damageWeights: weights(0.3, 0.3, 0), speedWeights: weights(0.3, 0.7, 0), interval: 0.8, penetration: 0, reach: 30 };
  const blade = (minDamage, maxDamage, interval, reach) => ({ minDamage, maxDamage, damageWeights: weights(0.5, 0.5, 0), speedWeights: weights(0.3, 0.7, 0), interval, penetration: 0.22, reach });

  // The slots and the Layer come from the kind of equipment.
  function worn(name, art, weight, modifiers, more = {}, tint = null) {
    const { slots, layer, hide_lower_layers } = EQUIPMENT[art];
    return { name, category: more.weapon ? "weapon" : "armour", weight, look: { art, tint }, equipment: { slots, layer, hide_lower_layers, modifiers }, ...more };
  }
  const TEMPLATES = {
    ironSword: worn("Broken Iron Sword", "sword", 8, {}, { weapon: blade(4, 9, 0.75, 60) }),
    twoHandedSword: worn("Two-Handed Sword", "two-handed-sword", 22, {}, { weapon: blade(16, 30, 1.2, 80) }),
    staff: worn("Wooden Staff", "staff", 10, { magicDamage: 10 }, { weapon: { ...blade(4, 9, 1.1, 54), damageWeights: weights(0.3, 0, 0), speedWeights: weights(0.3, 0, 0.5), penetration: 0, ranged: { magicDamageShare: 0.12, speed: 430, radius: 4, range: 250 } } }),
    shield: worn("Wooden Shield", "shield", 18, { armour: 6 }),
    helmet: worn("Iron Helmet", "full-helmet", 12, { armour: 4 }),
    shirt: worn("Linen Shirt", "shirt", 2, {}, {}, "#d9cdb4"),
    mailShirt: worn("Mail Shirt", "mail-shirt", 35, { armour: 10, dodgeRate: -0.02 }),
    boots: worn("Leather Boots", "boots", 5, { armour: 1 }, {}, "#5a4034"),
    cloak: worn("Old Cloak", "cloak", 4, { magicResistance: 0.05 }, {}, "#4a3a34"),
    potion: { name: "Healing Potion", category: "consumable", weight: 1, count: 3, consumable: { effects: { hp: 60 } } },
    scroll: { name: "Scroll of Blizzard", category: "scroll", weight: 1, scroll: { skillId: "blizzard-1" } },
    ironOre: { name: "Iron Ore", category: "material", weight: 40 },
  };
  const ENCHANTMENTS = [
    { name: "Embers", modifiers: { physicalDamage: 6, magicDamage: 12 } },
    { name: "The Bear", modifiers: { strength: 3 } },
    { name: "The Raven", modifiers: { criticalRate: 0.05, hitRate: 0.1 } },
  ];
  const BUFFS = [
    { id: "Battle Cry", modifiers: { strength: 5, armour: 5 }, remainingTime: 30 },
    { id: "Curse of Weakness", modifiers: { strength: -20 }, remainingTime: 30 },
  ];

  // A first look for a new character.
  function firstLook(gender) {
    return { build: "standard", face: "face-1", skinColor: "light", hairstyle: Object.keys(HAIRSTYLES[gender])[0], hairColor: "brown", beard: null };
  }
  const newCharacter = (type, profile, appearance) => new Character({ type, profile, appearance, attributes: START_ATTRIBUTES });

  // One Party with three members, so that there is something to look at.
  function fillWithSamples(roster) {
    const give = (character, names) => names.map((name) => {
      const item = roster.items.add(makeItem(TEMPLATES[name]));
      character.receive({ itemIds: [item.id] });
      return item;
    });
    const aldric = newCharacter("playable", { name: "Aldric", gender: "male", background: "miner" }, { ...firstLook("male"), build: "strong", beard: "full-beard" });
    const elara = newCharacter("nonPlayable", { name: "Elara", gender: "female", background: "apprentice" }, { ...firstLook("female"), face: "face-2", hairColor: "auburn", skinColor: "fair" });
    const bram = newCharacter("nonPlayable", { name: "Bram", gender: "male", background: "brawler" }, { ...firstLook("male"), build: "slim", face: "face-2", skinColor: "tan", hairstyle: "medium-hair", hairColor: "black", beard: "stubble" });
    roster.addCharacter(aldric);
    const party = roster.partyOf(aldric);
    for (const c of [elara, bram]) roster.addCharacter(c, party);
    const [sword, shield, boots] = give(aldric, ["ironSword", "shield", "boots", "potion", "scroll"]);
    aldric.equip(sword, "mainHand");
    aldric.equip(shield, "offHand");
    aldric.equip(boots, "feet");
    enchant(sword, ENCHANTMENTS[0]);
    const [staff] = give(elara, ["staff", "cloak"]);
    elara.equip(staff, "mainHand");
    elara.learn("lightning-bolt-1");
    bram.learn("whirlwind-1");
    give(bram, ["mailShirt"]);
    aldric.receive({ gold: 25 });
  }

  Object.assign(NV, { BACKGROUNDS, SKILLS, UNARMED, TEMPLATES, ENCHANTMENTS, BUFFS, experienceToNext, firstLook, newCharacter, fillWithSamples });
})((globalThis.NV ??= {}));
