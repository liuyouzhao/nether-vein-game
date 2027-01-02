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
    // A gem sits in the socket of a staff or a wand.
    mainHand: { name: "Main hand", layers: ["held", "gem"] },
    offHand: { name: "Off hand", layers: ["held"] },
  };

  // hide_lower_layers belongs to the kind of equipment. Players cannot change it.
  // It hides every inner Layer of the same slot, never another slot or the body.
  //
  // Some equipment has more than one picture, and each one has its own colour. extra_images
  // are drawn on the main one: [{ art, name, tint, above_cloak, above_hair }]. Without a tint they have the
  // colour of the main one. above_cloak: true is for shoulder plates, which lie on a cloak. above_hair: true is for
  // the horns of a mask, which are drawn after the hair.
  // covers_body: false is for something on the back that leaves the hips and the hands free.
  // shoulder_plates: what happens to shoulder plates with this cloak or robe. They are "below" it, or "hidden" when it covers
  // both shoulders completely. Without it, they lie on it.
  //
  // art: the name of its picture, when it is not the name of the item itself.
  // fits: a decoration or a gem can only be used with one of these.
  // like: it is held like this item, and has the same Animations: { slot: id }. Without it, an item is held in its own way.
  // shape: an item in the Off hand that a robe covers in another way than a censer. "upright" stands in the hand, and
  // "wide" hangs below it but is as wide as the body. See SHAPE_IN_ROBE in draw-order.js.
  // fixed: the tint does not change its colours. An extra image can have this too.
  // stone: a crystal, a gem, ice or a bottle of glass. What it mirrors stays white in every tint. An extra image can have this too.
  // sheer: from 0 to 1, only for an extra image of a held item: how much of it can be seen. The images before it are seen through it.
  // body_type: only this body type can wear it. Without it, everybody can.
  // opacity: from 0 to 1, for thin cloth that shows the skin below it.
  const kind = (name, slots, layer, hide_lower_layers = false) => ({ name, slots, layer, hide_lower_layers });
  const female = (...args) => ({ ...kind(...args), body_type: "female" });
  // Round shoulders belong to every Full Plate.
  const fullPlate = (item) => ({ ...item, extra_images: [{ art: "plate-shoulders", name: "Shoulders", above_cloak: true }] });
  const HANDS = ["mainHand", "offHand"], METAL = "#8f9298", WOOD = "#6a4a32", LEATHER = "#4a3426", CORD = "#3a291c";
  const male = (...args) => ({ ...kind(...args), body_type: "male" });
  // One more picture with its own colour.
  const and = (item, ...images) => ({ ...item, extra_images: images.map(([art, name, tint, fixed]) => ({ art, name, tint, ...(fixed && { fixed }) })) });
  // A name for every id: { id: name }.
  const all = (names, make) => Object.fromEntries(Object.entries(names).map(([id, name]) => [id, make(id, name)]));
  const heldAs = (like, item) => ({ ...item, like: Object.fromEntries(item.slots.map((slot) => [slot, like[slot] ?? like])) });
  const armed = (slots, like) => (id, name) => heldAs(like, and(kind(name, slots, "held"), [`${id}-handle`, "Handle", WOOD]));
  // The same, for { id: [name, the usual tint of its second picture, the name of this picture] }.
  const armedIn = (slots, like, list) => Object.fromEntries(Object.entries(list).map(([id, [name, tint, part = "Handle"]]) => [id, heldAs(like, and(kind(name, slots, "held"), [`${id}-handle`, part, tint]))]));
  // Only for the Off hand. It is held like a shield, but it cannot attack, parry or block.
  const carried = (name, ...images) => heldAs("censer", and(kind(name, ["offHand"], "held"), ...images));
  const upright = (...args) => ({ ...carried(...args), shape: "upright" }), wide = (...args) => ({ ...carried(...args), shape: "wide" });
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
    "goat-skull-helmet": and(kind("Goat Skull Helmet", ["head"], "headgear"), ["goat-skull-helmet-extra", "Horns", "#5a4c3c"]),
    "antler-headdress": and(kind("Antler Headdress", ["head"], "headgear"), ["antler-headdress-extra", "Antlers", "#a8987a"]),
    ...all({ "leather-helmet": "Leather Helmet", "bishop-crown": "Bishop's Crown", "bishop-mitre": "Bishop's Mitre", "straw-hat": "Conical Straw Hat", "inquisitor-hat": "Inquisitor's Hat", headscarf: "Headscarf" }, (id, name) => kind(name, ["head"], "headgear")),
    "plague-mask": and(kind("Plague Mask", ["head"], "headgear"), ["plague-mask-extra", "Glasses", METAL]),
    "grey-visitor-helmet": { ...kind("Grey Visitor Helmet", ["head"], "headgear"), extra_images: [{ art: "grey-visitor-helmet-extra", name: "Eyes", tint: "#1a1a20", stone: true }] },
    circlet: { ...kind("Circlet", ["head"], "headgear"), extra_images: [{ art: "circlet-extra", name: "Stone", tint: "#7a2430", stone: true }] },
    "winged-circlet": and(kind("Winged Circlet", ["head"], "headgear"), ["winged-circlet-extra", "Wings", METAL]),
    "wolf-head": and(kind("Wolf Head", ["head"], "headgear"), ["wolf-head-extra", "Teeth", "#cfc6b0"]),
    "bear-head": and(kind("Bear Head", ["head"], "headgear"), ["bear-head-extra", "Teeth", "#cfc6b0"]),
    ...all({ ...HATS, "wanderer-hood": "Wanderer Hood" }, (id, name) => kind(name, ["head"], "headgear")),
    "mail-hood": kind("Mail Hood", ["head"], "headgear"),
    // ---- Headgear of common people ----
    ...all({ "linen-coif": "Linen Coif", "felt-cap": "Felt Cap", "flat-cap": "Flat Cap", "farmers-straw-hat": "Farmer's Straw Hat", "liripipe-hood": "Liripipe Hood", "merchants-chaperon": "Merchant's Chaperon" }, (id, name) => kind(name, ["head"], "headgear")),
    ...all({ wimple: "Wimple", bonnet: "Bonnet" }, (id, name) => female(name, ["head"], "headgear")),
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
    "eye-patch": kind("Eye Patch", ["face"], "mask"),
    "demon-mask": { ...kind("Demon Mask", ["face"], "mask"), extra_images: [{ art: "demon-mask-teeth", name: "Teeth", tint: "#c8bc9c" }, { art: "demon-mask-horns", name: "Horns", tint: "#8a7a60", above_hair: true }] },
    ...all({ "crystal-necklace": "Crystal Necklace", "gem-necklace": "Gem Necklace", "wolf-tooth-necklace": "Wolf Tooth Necklace", "horn-necklace": "Horn Necklace" }, (id, name) => ({ ...and(kind(name, ["neck"], "necklace"), [`${id}-setting`, "Setting", METAL], ["necklace-cord", "Cord", LEATHER]), ...(["crystal-necklace", "gem-necklace"].includes(id) && { stone: true }) })),
    ...all({ "cross-necklace": "Cross Necklace", "skull-necklace": "Skull Necklace", "leaf-necklace": "Leaf Necklace", "pentagram-necklace": "Pentagram Necklace",
      "sword-necklace": "Sword Necklace", "crescent-necklace": "Crescent Necklace", "triangle-necklace": "Triangle Necklace", "eagle-necklace": "Eagle Necklace", "rune-necklace": "Rune Necklace",
      "ring-necklace": "Ring Necklace", "hexagram-necklace": "Hexagram Necklace", "bat-necklace": "Bat Necklace",
    }, (id, name) => and(kind(name, ["neck"], "necklace"), ["necklace-cord", "Cord", LEATHER])),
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
      "preserved-head-in-a-bottle": "Preserved Head in a Bottle", "preserved-head": "Preserved Head", "preserved-womans-head": "Preserved Woman's Head", skull: "Skull", urn: "Urn", "large-cross": "Cross", "holy-water": "Holy Water",
      quiver: "Quiver", pouch: "Pouch", lantern: "Lantern",
    }, (id, name) => ({ ...hanging(id, name), ...(["preserved-head-in-a-bottle", "holy-water"].includes(id) && { stone: true }) })),
    "forbidden-magic-book": and(kind("Forbidden Magic Book", ["waist"], "hanging"), ["forbidden-magic-book-second", "Stars", null, true], ["forbidden-magic-book-fittings", "Fittings", METAL, true]),
    potions: { ...kind("Potions", ["waist"], "hanging"), stone: true, extra_images: [{ art: "potions-second", name: "Second potion", tint: "#4f7a4a", stone: true }, { art: "potions-fittings", name: "Fittings", tint: METAL, fixed: true }] },
    "gourd-bottle": and(kind("Gourd Bottle", ["waist"], "hanging"), ["gourd-bottle-fittings", "Fittings", CORD, true]),
    "grappling-hook": and(kind("Grappling Hook", ["waist"], "hanging"), ["grappling-hook-second", "Hook", "#5b5e64"], ["grappling-hook-fittings", "Fittings", CORD, true]),
    shirt: kind("Long-Sleeved Shirt", ["torso"], "shirt"),
    // Only the Real adapter draws these, and the trousers.
    "short-sleeved-shirt": male("Short-Sleeved Shirt", ["torso"], "shirt"),
    "cropped-shirt": kind("Cropped Shirt", ["torso"], "shirt"),
    "short-shirt": female("Short Shirt", ["torso"], "shirt"),
    "battle-dress": female("Battle Dress", ["torso"], "shirt"),
    "strapped-bodysuit": female("Strapped Bodysuit", ["torso"], "shirt"),
    "short-dress": female("Short Dress", ["torso"], "shirt"),
    "slit-dress": female("Slit Dress", ["torso"], "shirt"),
    "corset-dress": female("Corset Dress", ["torso"], "shirt"),
    // Clothes of common people.
    ...all({ "peasant-tunic": "Peasant Tunic", "patched-shirt": "Patched Shirt", "laced-shirt": "Laced Shirt", "ragged-tunic": "Ragged Tunic" }, (id, name) => kind(name, ["torso"], "shirt")),
    "vest-and-shirt": and(kind("Vest and Shirt", ["torso"], "shirt"), ["vest-and-shirt-vest", "Vest", "#5c4632"]),
    "work-apron": and(kind("Work Apron", ["torso"], "shirt"), ["work-apron-apron", "Apron", "#a3957a"]),
    "merchants-tunic": male("Merchant's Tunic", ["torso"], "shirt"),
    "peasant-dress": female("Peasant Dress", ["torso"], "shirt"),
    "apron-dress": and(female("Apron Dress", ["torso"], "shirt"), ["apron-dress-apron", "Apron", "#b8ad96"]),
    "tavern-dress": and(female("Tavern Dress", ["torso"], "shirt"), ["tavern-dress-dress", "Dress", "#6a3a30"]),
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
    "rib-breastplate": kind("Breastplate of Ribs", ["torso"], "plate"),
    "studded-leather-armour": and(kind("Studded Leather Armour", ["torso"], "plate"), ["studded-leather-armour-studs", "Studs", "#8b8e94"]),
    "guillotine-breastplate": and(kind("Guillotine Breastplate", ["torso"], "plate"), ["guillotine-breastplate-blade", "Blade", METAL]),
    "samurai-armour": and(kind("Samurai Armour", ["torso"], "plate"), ["samurai-armour-cords", "Cords", "#8e2b22"]),
    ...all({
      "apprentice-coat": "Apprentice Coat", "wizard-coat": "Wizard Coat", "high-wizard-coat": "High Wizard Coat", "head-wizard-coat": "Head Wizard Coat", "monastic-coat": "Monastic Coat", "nightwalker-coat": "Nightwalker Coat",
      "ranger-coat": "Ranger Coat", "knight-coat": "Knight Coat", "vampire-coat": "Vampire Coat", "vampire-count-coat": "Vampire Count Coat", "high-vampire-coat": "High Vampire Coat", "high-vampire-count-coat": "High Vampire Count Coat", "leather-coat": "Leather Coat", "priest-coat": "Priest's Coat", "bishop-coat": "Bishop's Coat", "burial-shroud-coat": "Short Burial Shroud",
    }, (id, name) => kind(name, ["torso"], "plate")),
    // It only covers the front, so sleeves are in front of it, as with a breastplate.
    "alchemists-apron": and(kind("Alchemist's Apron", ["torso"], "plate"), ["alchemists-apron-tools", "Tools", "#8fa89a"]),
    robe: kind("Robe", ["torso"], "robe", true),
    // Only the Real adapter draws socks and stockings.
    "long-socks": kind("Long Socks", ["legs"], "stockings"),
    "sheer-stockings": { ...female("Sheer Stockings", ["legs"], "stockings"), opacity: 0.55 },
    shorts: kind("Shorts", ["legs"], "shorts"),
    trousers: kind("Trousers", ["legs"], "shorts"),
    ...all({ "patched-trousers": "Patched Trousers", "loose-breeches": "Loose Breeches", "wrapped-trousers": "Wrapped Trousers", "rolled-up-trousers": "Rolled-up Trousers" }, (id, name) => kind(name, ["legs"], "shorts")),
    "two-coloured-hose": and(kind("Two-Coloured Hose", ["legs"], "shorts"), ["two-coloured-hose-left", "Left leg", "#a08a50"]),
    "mail-leggings": kind("Mail Leggings", ["legs"], "mail", true),
    "plate-leggings": kind("Plate Leggings", ["legs"], "plate", true),
    // It can be worn over trousers and mail, and together with Greaves.
    "knee-guards": kind("Knee Guards", ["legs"], "plate"),
    boots: kind("Boots", ["feet"], "footwear"),
    shoes: kind("Shoes", ["feet"], "footwear"),
    ...all({ "knight-boots": "Knight Boots", "ranger-boots": "Ranger Boots", "wizard-boots": "Wizard Boots", "short-boots": "Short Boots", "hide-boots": "Hide Boots", greaves: "Greaves", sandals: "Sandals", turnshoes: "Turnshoes", "work-boots": "Work Boots", "carved-clogs": "Carved Clogs", "foot-wraps": "Foot Wraps" }, (id, name) => kind(name, ["feet"], "footwear")),
    "wooden-clogs": and(kind("Wooden Clogs", ["feet"], "footwear"), ["wooden-clogs-straps", "Straps", LEATHER]),
    "samurai-boots": and(kind("Samurai Boots", ["feet"], "footwear"), ["samurai-boots-plates", "Plates", "#3a3a40"]),
    // The emblem of the Party is only on linen cloaks.
    cloak: { ...kind("Long Cloak", ["back"], "cloak"), shows_emblem: true },
    // Only the Real adapter draws these two.
    "short-cloak": { ...kind("Short Cloak", ["back"], "cloak"), shows_emblem: true },
    "pointed-cloak": { ...kind("Pointed Cloak", ["back"], "cloak"), shows_emblem: true },
    "bloodstained-cloak": { ...kind("Bloodstained Cloak", ["back"], "cloak"), shows_emblem: true },
    "fur-cloak": { ...kind("Fur Cloak", ["back"], "cloak"), shoulder_plates: "below" },
    "samurai-cloak": { ...and(kind("Samurai Cloak", ["back"], "cloak"), ["samurai-cloak-plates", "Plates", "#3a3a40"], ["samurai-cloak-cords", "Cords", "#8e2b22"]), shows_emblem: true, shoulder_plates: "below" },
    // Robes are cloaks without an emblem.
    ...all({
      "long-apprentice-robe": "Long Apprentice Robe", "short-apprentice-robe": "Short Apprentice Robe", "long-wizard-robe": "Long Wizard Robe", "short-wizard-robe": "Short Wizard Robe",
      "long-high-wizard-robe": "Long High Wizard Robe", "short-high-wizard-robe": "Short High Wizard Robe", "long-head-wizard-robe": "Long Head Wizard Robe", "short-head-wizard-robe": "Short Head Wizard Robe",
      "monastic-robe": "Monastic Robe", "nightwalker-robe": "Nightwalker Robe", "ranger-robe": "Ranger Robe", "knight-robe": "Knight Robe", "knight-order-robe": "Knight Order Robe", "vampire-robe": "Vampire Robe", "vampire-count-robe": "Vampire Count Robe", "high-vampire-robe": "High Vampire Robe", "high-vampire-count-robe": "High Vampire Count Robe", "bishop-robe": "Bishop's Robe", "shroud-robe": "Shroud Robe", "leaf-robe": "Leaf Robe", "all-seeing-eye-robe": "Robe of the All-Seeing Eye",
    }, (id, name) => ({ ...kind(name, ["back"], "cloak"), shoulder_plates: "hidden" })),
    // It hangs on the back like a cloak, but it covers neither the hips nor the hands.
    backpack: { ...and(kind("Backpack", ["back"], "cloak"), ["backpack-blanket", "Blanket", "#6a4038"]), covers_body: false },
    // ---- Oil Lamp ----
    // It hangs below either hand, and is not lit.
    "oil-lamp": heldAs({ mainHand: "sword", offHand: "censer" }, and(kind("Oil Lamp", HANDS, "held"), ["oil-lamp-horn", "Horn", "#b89a5c"])),
    // ---- Weapons ----
    // Every weapon has a picture of its metal, and one of its handle.
    ...all({
      sword: "Short Sword", dagger: "Dagger", spike: "Spike", "hunting-knife": "Hunting Knife", "samurai-short-blade": "Samurai Short Blade", "knight-sword": "Knight Sword", "ranger-sword": "Ranger Sword", rapier: "Rapier",
      scimitar: "Scimitar", "broad-scimitar": "Broad Scimitar", sickle: "Sickle", "samurai-second-blade": "Samurai Second Blade", "ninja-straight-blade": "Ninja Straight Blade",
      axe: "Axe", "double-axe": "Double Axe", hammer: "Hammer", mace: "Mace", torch: "Torch",
    }, armed(HANDS, "sword")),
    ...armedIn(HANDS, "sword", {
      "ritual-dagger": ["Ritual Dagger", LEATHER], "miners-pickaxe": ["Miner's Pickaxe", WOOD],
      "flame-bladed-sword": ["Flame-Bladed Sword", LEATHER], "spine-whip-sword": ["Spine Whip-Sword", LEATHER], "heretics-fork-blade": ["Heretic's Fork-Blade", LEATHER], "fractured-phase-blade": ["Fractured Phase-Blade", LEATHER],
      "spine-and-skull-blade": ["Spine and Skull Blade", "#33271f"], "inquisitors-handaxe": ["Inquisitor's Handaxe", "#5a4330"], "censer-flail": ["Censer Flail", "#5a4330"], "skull-heap-mace": ["Skull-Heap Mace", "#3a3836"],
      "holy-hammer": ["Holy Hammer", "#5a4330"], "iron-shod-cudgel": ["Iron-Shod Cudgel", "#5d4632"], "morning-star": ["Morning Star", "#5a4330"], flail: ["Flail", "#5a4330"],
      "long-claws": ["Long Claws", LEATHER], "short-claws": ["Short Claws", LEATHER], "fist-spike": ["Fist Spike", LEATHER], "jackal-hammer": ["Jackal Hammer", "#4a3426"], "duelling-sword": ["Duelling Sword", LEATHER],
    }),
    // Magic Shoot is for wands in the Main hand. In the Off hand, they strike like a sword.
    ...all({ "metal-wand": "Metal Wand" }, armed(HANDS, { mainHand: "wand", offHand: "sword" })),
    // It is all wood.
    "wooden-wand": { ...heldAs({ mainHand: "wand", offHand: "sword" }, kind("Wooden Wand", HANDS, "held")), art: "wooden-wand-handle" },
    // Both have a seat for a gem at the lower end. A gem can only be in the Main hand.
    ...armedIn(HANDS, { mainHand: "wand", offHand: "sword" }, { "wooden-wand-with-socket": ["Wooden Wand with a Socket", WOOD, "Wood"], "metal-wand-with-socket": ["Metal Wand with a Socket", LEATHER] }),
    staff: heldAs("staff", kind("Staff", ["mainHand"], "held")),
    ...all({ "staff-with-socket": "Staff with a Socket", "ring-staff": "Ring Staff", "cross-staff": "Cross Staff", "pentagram-staff": "Pentagram Staff", "great-cross-staff": "Great Cross Staff", "bone-hand-staff": "Bone Hand Staff", "horned-skull-staff": "Horned Skull Staff" }, armed(["mainHand"], "staff")),
    ...armedIn(["mainHand"], "staff", {
      "penitents-quarterstaff": ["Penitent's Quarterstaff", "#857a6a", "Wood"], "clerical-iron-staff": ["Clerical Iron Staff", LEATHER], "bishops-serpent-cross-staff": ["Bishop's Serpent Cross Staff", "#241f1e", "Wood"], "archbishops-crown-staff": ["Archbishop's Crown Staff", "#9b9da0", "Silver"],
    }),
    ...armedIn(["mainHand"], "staff", { "metal-staff": ["Metal Staff", LEATHER], "metal-staff-with-socket": ["Metal Staff with a Socket", LEATHER] }),
    // Staffs of necromancers, for curses, bones and souls.
    "cursers-staff": heldAs("staff", and(kind("Curser's Staff", ["mainHand"], "held"), ["cursers-staff-nails", "Nails", "#77787c"], ["cursers-staff-handle", "Handle", "#4a3628"])),
    "obsidian-staff": { ...heldAs("staff", and(kind("Obsidian Staff", ["mainHand"], "held"), ["obsidian-staff-handle", "Handle", "#5b5e64"])), stone: true },
    ...armedIn(["mainHand"], "staff", { "hangmans-staff": ["Hangman's Staff", "#5a4330"], "foot-of-the-dead": ["Foot of the Dead", "#8a7c66", "Rags"], "soul-reaper": ["Soul Reaper", "#3a2f2a"], "hellgate-lock-staff": ["Hellgate Lock Staff", "#4c4c52"] }),
    "legion-river-staff": { ...heldAs("staff", and(kind("Legion River Staff", ["mainHand"], "held"), ["legion-river-staff-cord", "Cord", "#8a7a5c"], ["legion-river-staff-handle", "Handle", "#5a4330"])), stone: true },
    // Staffs of demons.
    "dagon-staff": heldAs("staff", and(kind("Dagon Idol Staff", ["mainHand"], "held"), ["dagon-staff-tail", "Tail", "#5d7f68"], ["dagon-staff-handle", "Handle", "#4c4c52"])),
    ...armedIn(["mainHand"], "staff", { "dragon-head-staff": ["Dragon Head Staff", "#4c4c52"] }),
    // It is all wood too.
    "twisted-root-staff": { ...heldAs("staff", kind("Twisted Root Staff", ["mainHand"], "held")), art: "twisted-root-staff-handle" },
    ...all({ "crystal-gem": "Crystal", "orb-gem": "Orb", "skull-gem": "Skull" }, (id, name) => ({ ...heldAs("staff", kind(name, ["mainHand"], "gem")), fits: ["staff-with-socket", "metal-staff-with-socket"], ...(id !== "skull-gem" && { stone: true }) })),
    ...all({ "wand-crystal-gem": "Crystal for a Wand", "wand-orb-gem": "Orb for a Wand", "wand-skull-gem": "Skull for a Wand" }, (id, name) => ({ ...heldAs("wand", kind(name, ["mainHand"], "gem")), fits: ["wooden-wand-with-socket", "metal-wand-with-socket"], ...(id !== "wand-skull-gem" && { stone: true }) })),
    // The Off hand helps with these while they strike.
    ...all({
      "two-handed-sword": "Two-Handed Sword", "two-handed-knight-sword": "Two-Handed Knight Sword", "two-handed-ranger-sword": "Two-Handed Ranger Sword",
      "giant-sword": "Giant Sword", "two-handed-curved-sword": "Two-Handed Curved Sword", "heavy-blade": "Heavy Blade", "samurai-long-blade": "Samurai Long Blade",
      "two-handed-axe": "Two-Handed Axe", "giant-axe": "Giant Axe", "square-hammer": "Square Hammer", scythe: "Scythe",
    }, armed(["mainHand"], "two-handed-sword")),
    ...armedIn(["mainHand"], "two-handed-sword", {
      swordbreaker: ["Swordbreaker", LEATHER], "jawbone-greatsword": ["Jawbone Greatsword", "#33271f"], "recurved-bone-blade": ["Recurved Bone Blade", "#2b2624"], "executioners-crescent-axe": ["Executioner's Crescent Axe", "#4a3628"], "closed-hook-axe": ["Closed Hook Axe", "#4a3628"],
      "jawbone-double-axe": ["Jawbone Double Axe", "#3a2c22"], "branding-hammer": ["Branding Hammer", "#3a2c22"], "reapers-bone-scythe": ["Reaper's Bone Scythe", "#3a2f2a"],
    }),
    "demon-great-axe": heldAs("two-handed-sword", { ...kind("Demon Great Axe", ["mainHand"], "held"), extra_images: [{ art: "demon-great-axe-void", name: "Void", tint: "#9a4ae0", stone: true }, { art: "demon-great-axe-handle", name: "Handle", tint: "#33271f" }] }),
    "astaroth-greatsword": heldAs("two-handed-sword", and(kind("Astaroth Greatsword", ["mainHand"], "held"), ["astaroth-greatsword-goddess", "Goddess", "#a8843c"], ["astaroth-greatsword-handle", "Handle", LEATHER])),
    // The Main hand draws the bow.
    ...all({ bow: "Long Bow", "short-bow": "Short Bow", "metal-long-bow": "Metal Long Bow", "metal-short-bow": "Metal Short Bow" }, (id, name) => heldAs("bow", and(kind(name, ["offHand"], "held"), [`${id}-string`, "String", null, true]))),
    "demon-hunters-bow": heldAs("bow", and(kind("Demon Hunter's Bow", ["offHand"], "held"), ["demon-hunters-bow-silver", "Silver", "#d2d6dc"], ["demon-hunters-bow-string", "String", null, true])),
    arrow: { ...kind("Arrow", ["mainHand"], "held"), fixed: true },
    ...all({
      shield: "Large Wooden Shield", "small-round-wooden-shield": "Small Round Wooden Shield", "large-round-wooden-shield": "Large Round Wooden Shield", "small-round-metal-shield": "Small Round Metal Shield",
      "large-round-metal-shield": "Large Round Metal Shield", "large-metal-shield": "Large Metal Shield", "tower-shield": "Tower Shield", "wall-shield": "Wall Shield",
    }, (id, name) => heldAs("shield", and(kind(name, ["offHand"], "held"), [`${id}-fittings`, "Fittings", METAL]))),
    censer: carried("Censer"),
    "soul-lantern": carried("Soul Lantern", ["soul-lantern-glass", "Glass", "#7fa39a"]),
    chalice: upright("Chalice"),
    "overflowing-chalice": upright("Overflowing Chalice"),
    handbell: carried("Handbell", ["handbell-handle", "Handle", LEATHER]),
    astrolabe: upright("Astrolabe", ["astrolabe-handle", "Handle", LEATHER]),
    hourglass: upright("Hourglass", ["hourglass-sand", "Sand", "#b39a5c"]),
    "prism-crystal": { ...upright("Prism Crystal"), stone: true },
    "reliquary-finger-cage": carried("Reliquary Finger-Cage", ["reliquary-finger-cage-finger", "Finger", "#c2a58a"]),
    "bound-twig-cross": upright("Bound Twig Cross", ["bound-twig-cross-rope", "Rope", "#8a7452"]),
    "stoppered-spell-jar": { ...carried("Stoppered Spell-Jar", ["stoppered-spell-jar-fittings", "Fittings", "#9a7a52"]), stone: true },
    "fang-and-bone-fetish": upright("Fang and Bone Fetish", ["fang-and-bone-fetish-herbs", "Herbs", "#7a7048"]),
    // ---- The schools of magic ----
    // Energy.
    "chain-crystal": { ...carried("Chain Crystal", ["chain-crystal-chain", "Chain", METAL]), stone: true },
    "oil-bottle": carried("Oil Bottle", ["oil-bottle-cord", "Cord", "#8a7a5c"]),
    "spell-essence-bottle": { ...carried("Spell Essence Bottle", ["spell-essence-bottle-chain", "Chain", METAL]), stone: true },
    "ash-jar": carried("Ash Jar", ["ash-jar-cord", "Cord", "#6a5238"]),
    "jobs-whirlwind": carried("Job's Whirlwind", ["jobs-whirlwind-man", "Man", "#a08a72"]),
    "ice-bowl": { ...carried("Ice Bowl", ["ice-bowl-frame", "Frame", "#6c6e73"]), stone: true },
    "brimstone-pendant": carried("Brimstone Pendant", ["brimstone-pendant-chain", "Chain", "#5b5a5c"]),
    "bull-and-barrels-pendant": carried("Bull and Barrels Pendant", ["bull-and-barrels-pendant-barrels", "Barrels", "#7a5838"]),
    // Spells.
    "pentagram-pendant": carried("Pentagram Pendant", ["pentagram-pendant-chains", "Chains", "#6c6e73"]),
    "crow-feather": upright("Crow Feather"),
    "scrying-mirror": upright("Scrying Mirror", ["scrying-mirror-glass", "Glass", "#3c3c44"]),
    "stuffed-owl": carried("Stuffed Owl", ["stuffed-owl-chain", "Chain", "#6c6e73"]),
    "nailed-curse-doll": carried("Nailed Curse Doll", ["nailed-curse-doll-nails", "Nails", "#77787c"]),
    "speared-curse-doll": carried("Speared Curse Doll", ["speared-curse-doll-spear", "Spear", "#7d8086"]),
    "bound-curse-doll": carried("Bound Curse Doll", ["bound-curse-doll-strips", "Strips", "#cfc8b8"]),
    // Miracles.
    "mass-lamp": carried("Mass Lamp", ["mass-lamp-glass", "Glass", "#d2cab4"]),
    "reliquary-box": wide("Reliquary Box", ["reliquary-box-fittings", "Fittings", "#a08a50"]),
    "scripture-scroll": upright("Scripture Scroll", ["scripture-scroll-rods", "Rods", "#5a3c28"]),
    // Prophecy.
    shofar: wide("Shofar", ["shofar-chain", "Chain", "#77787c"]),
    "portable-lyre": wide("Portable Lyre", ["portable-lyre-strings", "Strings", "#c8bc9c"]),
    "prophecy-tablet": wide("Prophecy Tablet", ["prophecy-tablet-cord", "Cord", "#6a5238"]),
    // Nature.
    "blackthorn-branch": upright("Blackthorn Branch", ["blackthorn-branch-berries", "Berries", "#3c4468"]),
    "oak-branch": upright("Oak Branch", ["oak-branch-leaves", "Leaves", "#8a6a34"]),
    "rotten-branch": upright("Rotten Branch", ["rotten-branch-mushrooms", "Mushrooms", "#a88a60"]),
    "poison-bottle": { ...carried("Poison Bottle", ["poison-bottle-seal", "Seal", "#6e2a24"]), stone: true },
    // Necromancy.
    "embalmed-head": carried("Embalmed Head", ["embalmed-head-hair", "Hair", "#3a2c22"]),
    "carried-urn": carried("Carried Urn", ["carried-urn-cord", "Cord", "#6a5238"]),
    "incorrupt-shin": { ...carried("Incorrupt Shin"), extra_images: [{ art: "incorrupt-shin-veil", name: "Veil", tint: "#e8e4dc", sheer: 0.42 }] },
    "bone-lantern": carried("Bone Lantern", ["bone-lantern-fittings", "Fittings", "#6c6a68"]),
    "skull-pendant": carried("Skull Pendant", ["skull-pendant-chain", "Chain", "#6c6e73"]),
    // Space and time.
    "void-box": carried("Void Box", ["void-box-pattern", "Pattern", "#8a7ab0"]),
    "void-pyramid": carried("Void Pyramid", ["void-pyramid-pattern", "Pattern", "#7a9ab0"]),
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

  // The pictures of crystals, gems, ice and bottles of glass.
  const STONES = new Set(Object.entries(EQUIPMENT).flatMap(([id, item]) => [{ art: item.art ?? id, stone: item.stone }, ...(item.extra_images ?? [])]).filter(({ stone }) => stone).map(({ art }) => art));

  Object.assign(NV, { SLOTS, EQUIPMENT, HAIRSTYLES, BEARDS, FIXED, STONES, heldLike });
})((globalThis.NV ??= {}));
