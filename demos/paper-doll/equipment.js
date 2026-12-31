// Equipment slots, their Layers, and the kinds of equipment. Pure data.
((NV) => {
  // Layers of each Equipment slot, from the inside to the outside.
  // Hair and beard are replaceable parts of the body, but they take part in the
  // head slot.
  const SLOTS = {
    head: { name: "Head", layers: ["hair", "beard", "headgear", "decoration"] },
    face: { name: "Face", layers: ["mask"] },
    neck: { name: "Neck", layers: ["necklace"] },
    // A coat is on the Layer of plate.
    torso: { name: "Torso", layers: ["shirt", "mail", "plate", "robe"] },
    gauntlets: { name: "Gauntlets", layers: ["gauntlets"] },
    waist: { name: "Waist", layers: ["belt", "hanging"] },
    legs: { name: "Legs", layers: ["stockings", "shorts", "mail", "plate"] },
    feet: { name: "Feet", layers: ["footwear"] },
    // A figure wears a cloak or a robe.
    back: { name: "Back", layers: ["cloak"] },
    mainHand: { name: "Main hand", layers: ["held"] },
    offHand: { name: "Off hand", layers: ["held"] },
  };

  // hide_lower_layers belongs to the kind of equipment. Players cannot change it.
  // It hides every inner Layer of the same slot, never another slot or the body.
  //
  // Some equipment has more than one picture, and each one has its own colour. extra_images
  // are drawn on the main one: [{ art, name, tint, above_cloak }]. Without a tint they have the
  // colour of the main one. above_cloak: true is for shoulder plates, which lie on a cloak.
  //
  // art: the name of its picture, when it is not the name of the item itself.
  // fits: a decoration can only be worn with one of these.
  // like: it is held like this item, and has the same Animations: { slot: id }.
  // fixed: the tint does not change its colours. An extra image can have this too.
  // like: it is held like this item, and has the same Animations: { slot: id }. Without it, an item is held in its own way.
  // fixed: the tint does not change its colours. An extra image can have this too.
  // like: it is held like this item, and has the same Animations: { slot: id }. Without it, an item is held in its own way.
  // fixed: the tint does not change its colours. An extra image can have this too.
  // body_type: only this body type can wear it. Without it, everybody can.
  // opacity: from 0 to 1, for thin cloth that shows the skin below it.
  const kind = (name, slots, layer, hide_lower_layers = false) => ({ name, slots, layer, hide_lower_layers });
  const female = (...args) => ({ ...kind(...args), body_type: "female" });
  // Round shoulders belong to every Full Plate.
  const fullPlate = (item) => ({ ...item, extra_images: [{ art: "plate-shoulders", name: "Shoulders", above_cloak: true }] });
  const HANDS = ["mainHand", "offHand"], METAL = "#8f9298", WOOD = "#6a4a32", LEATHER = "#4a3426";
  const male = (...args) => ({ ...kind(...args), body_type: "male" });
  // One more picture with its own colour.
  const and = (item, ...images) => ({ ...item, extra_images: images.map(([art, name, tint, fixed]) => ({ art, name, tint, ...(fixed && { fixed }) })) });
  // A name for every id: { id: name }.
  const all = (names, make) => Object.fromEntries(Object.entries(names).map(([id, name]) => [id, make(id, name)]));
  const heldAs = (like, item) => ({ ...item, like: Object.fromEntries(item.slots.map((slot) => [slot, like[slot] ?? like])) });
  const armed = (slots, like) => (id, name) => heldAs(like, and(kind(name, slots, "held"), [`${id}-handle`, "Handle", WOOD]));
  const hanging = (id, name) => and(kind(name, ["waist"], "hanging"), [`${id}-fittings`, "Fittings", METAL, true]);
  const LEVELS = { apprentice: "Apprentice", wizard: "Wizard", "high-wizard": "High Wizard", "head-wizard": "Head Wizard" };
  const HATS = { "pointed-hat": "Pointed Hat", "round-hat": "Round Hat", "wizard-hood": "Wizard Hood" };
  // Horns and wings fit these helmets.
  const WITH_HORNS = ["round-helmet", "nasal-helmet", "open-helmet", "full-helmet", "knight-helmet", "great-helm"];
  const EQUIPMENT = {
    "short-hair": kind("Short hair", ["head"], "hair"),
    "long-hair": kind("Long hair", ["head"], "hair"),
    // Only the Real adapter draws these.
    "medium-hair": kind("Medium hair", ["head"], "hair"),
    "wild-hair": kind("Wild hair", ["head"], "hair"),
    "samurai-tail": kind("Samurai Tail", ["head"], "hair"),
    ranger: kind("Ranger", ["head"], "hair"),
    elven: kind("Elven", ["head"], "hair"),
    "twin-tails": kind("Twin Tails", ["head"], "hair"),
    "high-ponytail": kind("High Ponytail", ["head"], "hair"),
    "low-ponytail": kind("Low Ponytail", ["head"], "hair"),
    "soft-waves": kind("Soft Waves", ["head"], "hair"),
    "half-up": kind("Half-Up", ["head"], "hair"),
    "fringe-waves": kind("Fringe Waves", ["head"], "hair"),
    "feather-cut": kind("Feather Cut", ["head"], "hair"),
    "wolf-cut": kind("Wolf Cut", ["head"], "hair"),
    "side-part-waves": kind("Side-Part Waves", ["head"], "hair"),
    bob: kind("Bob", ["head"], "hair"),
    "hime-cut": kind("Hime cut", ["head"], "hair"),
    "pixie-cut": kind("Pixie cut", ["head"], "hair"),
    stubble: kind("Stubble", ["head"], "beard"),
    "side-whiskers": kind("Side whiskers", ["head"], "beard"),
    "full-beard": kind("Full beard", ["head"], "beard"),
    // Helmets are drawn after the hair, so long hair can be seen below them.
    "full-helmet": kind("Full helmet", ["head"], "headgear"),
    // Only the Real adapter draws this one.
    "open-helmet": kind("Open Helmet", ["head"], "headgear"),
    "wizard-hat": kind("Wizard hat", ["head"], "headgear"),
    ...all({ "round-helmet": "Round Helmet", "nasal-helmet": "Nasal Helmet", "knight-helmet": "Knight Helmet", "great-helm": "Great Helm" }, (id, name) => kind(name, ["head"], "headgear")),
    "greek-helmet": and(kind("Greek Helmet", ["head"], "headgear"), ["greek-helmet-extra", "Crest", "#7a2420"]),
    "samurai-helmet": and(kind("Samurai Helmet", ["head"], "headgear"), ["samurai-helmet-extra", "Crescent", "#b8a05a"]),
    "skull-helmet": and(kind("Skull Helmet", ["head"], "headgear"), ["skull-helmet-extra", "Horns", "#6b5a45"]),
    "plague-mask": and(kind("Plague Mask", ["head"], "headgear"), ["plague-mask-extra", "Glasses", METAL]),
    circlet: and(kind("Circlet", ["head"], "headgear"), ["circlet-extra", "Stone", "#7a2430"]),
    "winged-circlet": and(kind("Winged Circlet", ["head"], "headgear"), ["winged-circlet-extra", "Wings", METAL]),
    "wolf-head": and(kind("Wolf Head", ["head"], "headgear"), ["wolf-head-extra", "Teeth", "#cfc6b0"]),
    "bear-head": and(kind("Bear Head", ["head"], "headgear"), ["bear-head-extra", "Teeth", "#cfc6b0"]),
    ...all({ ...HATS, "wanderer-hood": "Wanderer Hood" }, (id, name) => kind(name, ["head"], "headgear")),
    "monk-hood": male("Monk Hood", ["head"], "headgear"),
    "nun-veil": and(female("Nun Veil", ["head"], "headgear"), ["nun-veil-cloth", "Cloth", "#d8d2c6"]),
    // Decorations have their own pictures and tint. A figure has one of them.
    "metal-horns": { ...kind("Horns", ["head"], "decoration"), fits: WITH_HORNS },
    "metal-wings": { ...kind("Wings", ["head"], "decoration"), fits: WITH_HORNS },
    "knight-helmet-extra": { ...kind("Plume", ["head"], "decoration"), fits: ["knight-helmet"] },
    "great-helm-extra": { ...kind("Cross", ["head"], "decoration"), fits: ["great-helm"] },
    ...Object.fromEntries(Object.entries(LEVELS).flatMap(([level, name]) => Object.keys(HATS).map((hat) => [`${level}-${hat}-trim`, { ...kind(`${name} Decoration`, ["head"], "decoration"), fits: [hat] }]))),
    // ---- Face, neck and arms ----
    "cloth-mask": kind("Cloth Mask", ["face"], "mask"),
    "metal-mask": kind("Metal Mask", ["face"], "mask"),
    ...all({ "crystal-necklace": "Crystal Necklace", "gem-necklace": "Gem Necklace" }, (id, name) => and(kind(name, ["neck"], "necklace"), [`${id}-setting`, "Setting", METAL], ["necklace-cord", "Cord", LEATHER])),
    ...all({ "cross-necklace": "Cross Necklace", "skull-necklace": "Skull Necklace", "leaf-necklace": "Leaf Necklace", "pentagram-necklace": "Pentagram Necklace" }, (id, name) => and(kind(name, ["neck"], "necklace"), ["necklace-cord", "Cord", LEATHER])),
    ...all({ "half-plate-gauntlets": "Half Plate Gauntlets", "full-plate-gauntlets": "Full Plate Gauntlets", "half-leather-gauntlets": "Half Leather Gauntlets", "full-leather-gauntlets": "Full Leather Gauntlets" }, (id, name) => kind(name, ["gauntlets"], "gauntlets")),
    "samurai-gauntlets": and(kind("Samurai Gauntlets", ["gauntlets"], "gauntlets"), ["samurai-gauntlets-plates", "Plates", "#3a3a40"]),
    // ---- Waist ----
    "thin-belt": kind("Thin Belt", ["waist"], "belt"),
    "wide-belt": kind("Wide Belt", ["waist"], "belt"),
    "thin-belt-with-buckle": { ...and(kind("Thin Belt with Buckle", ["waist"], "belt"), ["small-buckle", "Buckle", METAL]), art: "thin-belt" },
    "wide-belt-with-buckle": { ...and(kind("Wide Belt with Buckle", ["waist"], "belt"), ["large-buckle", "Buckle", METAL]), art: "wide-belt" },
    // These hang at the left hip.
    ...all({
      "simple-magic-book": "Simple Magic Book", "solemn-magic-book": "Solemn Magic Book", "ornate-magic-book": "Ornate Magic Book", 
      "preserved-head-in-a-bottle": "Preserved Head in a Bottle", "preserved-head": "Preserved Head", skull: "Skull", urn: "Urn", "large-cross": "Cross", "holy-water": "Holy Water",
      quiver: "Quiver", pouch: "Pouch", lantern: "Lantern",
    }, hanging),
    "forbidden-magic-book": and(kind("Forbidden Magic Book", ["waist"], "hanging"), ["forbidden-magic-book-second", "Stars", null, true], ["forbidden-magic-book-fittings", "Fittings", METAL, true]),
    potions: and(kind("Potions", ["waist"], "hanging"), ["potions-second", "Second potion", "#4f7a4a"], ["potions-fittings", "Fittings", METAL, true]),
    shirt: kind("Long-Sleeved Shirt", ["torso"], "shirt"),
    // Only the Real adapter draws these, and the trousers.
    "short-sleeved-shirt": kind("Short-Sleeved Shirt", ["torso"], "shirt"),
    "cropped-shirt": kind("Cropped Shirt", ["torso"], "shirt"),
    "short-shirt": female("Short Shirt", ["torso"], "shirt"),
    "battle-dress": female("Battle Dress", ["torso"], "shirt"),
    "strapped-bodysuit": female("Strapped Bodysuit", ["torso"], "shirt"),
    "short-dress": female("Short Dress", ["torso"], "shirt"),
    "slit-dress": female("Slit Dress", ["torso"], "shirt"),
    "mail-shirt": kind("Mail Shirt", ["torso"], "mail"),
    "plate-armour": fullPlate(kind("Full Plate", ["torso"], "plate")),
    // Only the Real adapter draws all other plate.
    "plate-armour-front": fullPlate(female("Full Plate with Front Skirt", ["torso"], "plate")),
    "plate-armour-skirt": fullPlate(kind("Full Plate with Skirt", ["torso"], "plate")),
    breastplate: kind("Breastplate", ["torso"], "plate"),
    "breastplate-front": female("Breastplate with Front Skirt", ["torso"], "plate"),
    "breastplate-skirt": kind("Breastplate with Skirt", ["torso"], "plate"),
    // These cover only the front, and straps hold them.
    "curved-breastplate": kind("Curved Breastplate", ["torso"], "plate"),
    "chest-plate": kind("Chest Plate", ["torso"], "plate"),
    "left-chest-plate": kind("Left Chest Plate", ["torso"], "plate"),
    "samurai-armour": and(kind("Samurai Armour", ["torso"], "plate"), ["samurai-armour-cords", "Cords", "#8e2b22"]),
    ...all({
      "apprentice-coat": "Apprentice Coat", "wizard-coat": "Wizard Coat", "high-wizard-coat": "High Wizard Coat", "head-wizard-coat": "Head Wizard Coat", "monastic-coat": "Monastic Coat", "nightwalker-coat": "Nightwalker Coat",
      "ranger-coat": "Ranger Coat", "knight-coat": "Knight Coat", "vampire-coat": "Vampire Coat", "vampire-count-coat": "Vampire Count Coat", "leather-coat": "Leather Coat",
    }, (id, name) => kind(name, ["torso"], "plate")),
    robe: kind("Robe", ["torso"], "robe", true),
    // Only the Real adapter draws socks and stockings.
    "long-socks": kind("Long Socks", ["legs"], "stockings"),
    "sheer-stockings": { ...female("Sheer Stockings", ["legs"], "stockings"), opacity: 0.55 },
    shorts: kind("Shorts", ["legs"], "shorts"),
    trousers: kind("Trousers", ["legs"], "shorts"),
    "mail-leggings": kind("Mail Leggings", ["legs"], "mail", true),
    "plate-leggings": kind("Plate Leggings", ["legs"], "plate", true),
    // It can be worn over trousers and mail, and together with Greaves.
    "knee-guards": kind("Knee Guards", ["legs"], "plate"),
    boots: kind("Boots", ["feet"], "footwear"),
    shoes: kind("Shoes", ["feet"], "footwear"),
    ...all({ "knight-boots": "Knight Boots", "ranger-boots": "Ranger Boots", "wizard-boots": "Wizard Boots", greaves: "Greaves", sandals: "Sandals" }, (id, name) => kind(name, ["feet"], "footwear")),
    "wooden-clogs": and(kind("Wooden Clogs", ["feet"], "footwear"), ["wooden-clogs-straps", "Straps", LEATHER]),
    "samurai-boots": and(kind("Samurai Boots", ["feet"], "footwear"), ["samurai-boots-plates", "Plates", "#3a3a40"]),
    // The emblem of the Party is only on linen cloaks.
    cloak: { ...kind("Long Cloak", ["back"], "cloak"), shows_emblem: true },
    // Only the Real adapter draws these two.
    "short-cloak": { ...kind("Short Cloak", ["back"], "cloak"), shows_emblem: true },
    "pointed-cloak": { ...kind("Pointed Cloak", ["back"], "cloak"), shows_emblem: true },
    "fur-cloak": kind("Fur Cloak", ["back"], "cloak"),
    "samurai-cloak": { ...and(kind("Samurai Cloak", ["back"], "cloak"), ["samurai-cloak-plates", "Plates", "#3a3a40"], ["samurai-cloak-cords", "Cords", "#8e2b22"]), shows_emblem: true },
    // Robes are cloaks without an emblem.
    ...all({
      "long-apprentice-robe": "Long Apprentice Robe", "short-apprentice-robe": "Short Apprentice Robe", "long-wizard-robe": "Long Wizard Robe", "short-wizard-robe": "Short Wizard Robe",
      "long-high-wizard-robe": "Long High Wizard Robe", "short-high-wizard-robe": "Short High Wizard Robe", "long-head-wizard-robe": "Long Head Wizard Robe", "short-head-wizard-robe": "Short Head Wizard Robe",
      "monastic-robe": "Monastic Robe", "nightwalker-robe": "Nightwalker Robe", "ranger-robe": "Ranger Robe", "knight-robe": "Knight Robe", "vampire-robe": "Vampire Robe", "vampire-count-robe": "Vampire Count Robe",
    }, (id, name) => kind(name, ["back"], "cloak")),
    // ---- Weapons ----
    // Every weapon has a picture of its metal, and one of its handle.
    ...all({
      sword: "Short Sword", dagger: "Dagger", spike: "Spike", "hunting-knife": "Hunting Knife", "samurai-short-blade": "Samurai Short Blade", "knight-sword": "Knight Sword", "ranger-sword": "Ranger Sword", rapier: "Rapier",
      scimitar: "Scimitar", "moon-scimitar": "Moon Scimitar", "broad-scimitar": "Broad Scimitar", sickle: "Sickle", "samurai-second-blade": "Samurai Second Blade", "ninja-straight-blade": "Ninja Straight Blade",
      axe: "Axe", "double-axe": "Double Axe", hammer: "Hammer", mace: "Mace", torch: "Torch", "throwing-knife": "Throwing Knife", "throwing-axe": "Throwing Axe",
    }, armed(HANDS, "sword")),
    // One piece of metal.
    "ninja-star": heldAs("sword", kind("Ninja Star", HANDS, "held")),
    // Magic Shoot is for wands in the Main hand. In the Off hand, they strike like a sword.
    ...all({ "wooden-wand": "Wooden Wand", "metal-wand": "Metal Wand" }, armed(HANDS, { mainHand: "staff", offHand: "sword" })),
    staff: heldAs("staff", kind("Staff", ["mainHand"], "held")),
    ...all({ "staff-with-socket": "Staff with a Socket", "ring-staff": "Ring Staff", "cross-staff": "Cross Staff" }, armed(["mainHand"], "staff")),
    // The Off hand helps with these while they strike.
    ...all({
      "two-handed-sword": "Two-Handed Sword", "two-handed-knight-sword": "Two-Handed Knight Sword", "two-handed-ranger-sword": "Two-Handed Ranger Sword", "two-handed-broad-sword": "Two-Handed Broad Sword",
      "giant-sword": "Giant Sword", "two-handed-curved-sword": "Two-Handed Curved Sword", "heavy-blade": "Heavy Blade", "samurai-long-blade": "Samurai Long Blade",
      "two-handed-axe": "Two-Handed Axe", "giant-axe": "Giant Axe", "square-hammer": "Square Hammer", "round-hammer": "Round Hammer", scythe: "Scythe",
    }, armed(["mainHand"], "two-handed-sword")),
    // The Main hand draws the bow.
    ...all({ bow: "Long Bow", "short-bow": "Short Bow", "metal-long-bow": "Metal Long Bow", "metal-short-bow": "Metal Short Bow" }, (id, name) => heldAs("bow", and(kind(name, ["offHand"], "held"), [`${id}-string`, "String", null, true]))),
    arrow: { ...kind("Arrow", ["mainHand"], "held"), fixed: true },
    ...all({
      shield: "Large Wooden Shield", "small-round-wooden-shield": "Small Round Wooden Shield", "large-round-wooden-shield": "Large Round Wooden Shield", "small-round-metal-shield": "Small Round Metal Shield",
      "large-round-metal-shield": "Large Round Metal Shield", "large-metal-shield": "Large Metal Shield", "tower-shield": "Tower Shield", "wall-shield": "Wall Shield",
    }, (id, name) => heldAs("shield", and(kind(name, ["offHand"], "held"), [`${id}-fittings`, "Fittings", METAL]))),
  };

  // The Hairstyles that a player can choose for each body type.
  const HAIRSTYLES = {
    male: { "short-hair": "Short", "medium-hair": "Medium", "wild-hair": "Long", "samurai-tail": "Samurai Tail", ranger: "Ranger", elven: "Elven" },
    female: {
      "long-hair": "Long", bob: "Bob", "hime-cut": "Hime Cut", "pixie-cut": "Short", "twin-tails": "Twin Tails", "high-ponytail": "High Ponytail", "low-ponytail": "Low Ponytail",
      "soft-waves": "Soft Waves", "half-up": "Half-Up", "fringe-waves": "Fringe Waves", "feather-cut": "Feather Cut", "wolf-cut": "Wolf Cut", "side-part-waves": "Side-Part Waves",
    },
  };

  // Only for men. A beard has the colour of the hair.
  const BEARDS = { "full-beard": "Full Beard", stubble: "Stubble", "side-whiskers": "Side Whiskers" };

  // The item that this one is held like: ANIMATIONS only names these.
  const heldLike = (id, slot) => EQUIPMENT[id].like?.[slot] ?? id;
  // The pictures whose colours never change, with the tint that they are painted with: { art: tint }.
  const FIXED = Object.fromEntries(Object.entries(EQUIPMENT).flatMap(([id, item]) => [{ art: item.art ?? id, ...item }, ...(item.extra_images ?? [])]).filter(({ fixed }) => fixed).map(({ art, tint }) => [art, tint ?? LEATHER]));

  Object.assign(NV, { SLOTS, EQUIPMENT, HAIRSTYLES, BEARDS, FIXED, heldLike });
})((globalThis.NV ??= {}));
