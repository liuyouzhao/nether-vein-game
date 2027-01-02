// What a character can look like: the choices for the body, the usual colours, and the rows of things to wear. Pure data.
// Whoever lets somebody dress a character asks this. Which equipment exists, and where it is worn, is in equipment.js.
((NV) => {
  const NONE = "none";

  // ---- Choices: { id: name } ----
  const TYPES = { male: "Male", female: "Female" };
  const BUILDS = { male: { standard: "Standard", slim: "Slim", strong: "Strong" }, female: { standard: "Standard", athletic: "Athletic", attractive: "Attractive" } };
  const FACES = { "face-1": "Face 1", "face-2": "Face 2" };
  const SKINS = { "#f3d9c4": "Pale", "#f0c8a2": "Fair", "#e8b991": "Light", "#d3a277": "Olive", "#c98f67": "Tan", "#96603f": "Brown", "#6b432e": "Dark Brown", "#4a2f23": "Deep" };
  const HAIR_COLOURS = { "#5b3a26": "Brown", "#1f1b1d": "Black", "#3b271d": "Dark Brown", "#7d3b22": "Auburn", "#b5572f": "Red", "#c9a05c": "Blond", "#8b8783": "Grey", "#d9d5cf": "White" };
  const METALS = { "#8b8e94": "Iron", "#5b5e64": "Dark Iron", "#b4b9c2": "Steel", "#7a5a44": "Rusty", "#94713f": "Bronze", "#c29a45": "Gold", "#3a3b42": "Black", "#dfe3e6": "Silver", "#cfe0ee": "Mithril" };
  const WOODS = { "#6a4a32": "Brown", "#3f2c20": "Dark", "#8a6a48": "Light", "#4a3426": "Leather", "#7a2a26": "Red", "#2a2628": "Black", "#cfc6b0": "Bone" };
  const STONES = { "#7a2430": "Red", "#4f7a4a": "Green", "#3f6a9a": "Blue", "#7a4a9a": "Violet", "#c8a04a": "Amber", "#d8d2c6": "White" };
  const CLOTH = { "#b8a888": "Linen", "#cfc7b4": "White", "#7a5a40": "Brown", "#8a4a36": "Rust", "#8a2f34": "Red", "#d8b020": "Yellow", "#56603f": "Green", "#4a5a70": "Blue", "#77736c": "Grey", "#35323a": "Black" };
  const LEATHER = { "#5a4836": "Brown", "#6e4e34": "Leather", "#5c5a55": "Grey", "#454b35": "Green", "#3c4860": "Blue", "#2e2b31": "Black", "#9a8b70": "Linen" };
  const SOCKS = { "#2a2628": "Black", "#e8e4dc": "White", "#b98a68": "Skin", "#4a3a34": "Brown", "#77736c": "Grey", "#7a2c30": "Red", "#34405c": "Blue" };
  const CLOAKS = { "#6e2a24": "Red", "#7a4a2a": "Rust", "#4a3a2e": "Brown", "#39452f": "Green", "#2c3c52": "Blue", "#443050": "Purple", "#5a5753": "Grey", "#25232a": "Black", "#8d8882": "Grey Wolf", "#cfc8bb": "White Wolf", "#7a5436": "Brown Bear", "#37302d": "Black Bear" };
  const UNDERWEAR = { "#e6e2da": "White", "#2e2b31": "Black", "#77736c": "Grey", "#c99f80": "Skin", "#8a2f34": "Red", "#4a5a70": "Blue" };
  const EMBLEM_COLOURS = { "#d8c9a4": "Bone", "#b8893a": "Gold", "#8a2f28": "Red", "#4a6a8a": "Blue", "#1c1a1e": "Black", [NONE]: "None" };

  // Everything that can be worn: one row for every Layer of a slot. What is in a list comes from
  // EQUIPMENT and from the sheets, so new equipment is here as soon as it has sheets.
  const ROWS = [
    { slot: "mainHand", layer: "gem", name: "Gem", tints: STONES },
    { slot: "head", layer: "headgear", name: "Headgear", tints: METALS },
    { slot: "head", layer: "decoration", name: "Decoration", tints: METALS },
    { slot: "face", layer: "mask", name: "Mask", tints: METALS },
    { slot: "neck", layer: "necklace", name: "Necklace", tints: STONES },
    { slot: "back", layer: "cloak", name: "Cloak, robe, backpack", tints: CLOAKS },
    { slot: "torso", layer: "plate", name: "Coat, plate", tints: METALS },
    { slot: "torso", layer: "mail", name: "Mail", tints: METALS },
    { slot: "torso", layer: "shirt", name: "Shirt, dress", tints: CLOTH },
    { slot: "gauntlets", layer: "gauntlets", name: "Gauntlets", tints: METALS },
    { slot: "waist", layer: "belt", name: "Belt", tints: WOODS },
    { slot: "waist", layer: "hanging", name: "At the waist", tints: STONES },
    { slot: "legs", layer: "plate", name: "Leg plate", tints: METALS },
    { slot: "legs", layer: "mail", name: "Leg mail", tints: METALS },
    { slot: "legs", layer: "shorts", name: "Trousers", tints: LEATHER },
    { slot: "legs", layer: "stockings", name: "Socks", tints: SOCKS },
    { slot: "feet", layer: "footwear", name: "Footwear", tints: LEATHER },
  ].map((row) => ({ ...row, key: row.slot + "-" + row.layer }));
  // These begin with a colour of cloth or leather, and not with the first one of their row.
  const isCloth = (id) => id !== "mail-hood" && /-coat$|-hat$|-hood$|-veil$|-mitre$|headscarf|eye-patch|antler|cloth-|plague|leather|corset|samurai-(gauntlets|boots)/.test(id);
  const PALETTES = { metal: METALS, wood: WOODS, stone: STONES, cloth: CLOTH, leather: LEATHER, socks: SOCKS, cloak: CLOAKS };
  const ALL_TINTS = { ...METALS, ...CLOTH, ...WOODS, ...STONES };
  const HANDS = { mainHand: "Main hand", offHand: "Off hand" };
  // The groups of weapons in a list, by the item that they are held like.
  const HELD_GROUPS = { "One-handed": ["sword"], Magic: ["staff", "wand"], "Two-handed": ["two-handed-sword"], Bows: ["bow"], Shields: ["shield"], "Only for the Off hand": ["censer"], Arrows: ["arrow"] };

  // What is held has the colours of metal and wood.
  const HELD_TINTS = { ...METALS, ...WOODS };
  const CLOTHING_TINTS = { ...CLOTH, ...CLOAKS };

  // ---- Usual colours ----
  // A new item begins with its own colour from USUAL. Without one, it has the colour of its material, or the first one of its row.
  const SHIELD_OF_WOOD = /wooden-shield$|^shield$/, OF_WOOD = /^staff$|^wooden-wand$|^bow$|^short-bow$/;
  const USUAL = { quiver: "#5a4030", pouch: "#5a4030", skull: "#cfc6b0", urn: "#77736c", lantern: "#8b8e94", "large-cross": "#8b8e94", "holy-water": "#a8c0c8", "preserved-head": "#a08468", "preserved-womans-head": "#b39c86", "simple-magic-book": "#5a4030", "solemn-magic-book": "#3a3b42", "forbidden-magic-book": "#2f2430", "cross-necklace": "#b4b9c2", "pentagram-necklace": "#b4b9c2", "skull-necklace": "#cfc6b0", "leaf-necklace": "#4f7a4a", "wolf-head": "#5a5753", "bear-head": "#4a3a2e", "skull-helmet": "#cfc6b0", "plague-mask": "#35323a", "nun-veil": "#25232a", "samurai-helmet": "#3a3b42", "knight-helmet-extra": "#7a2a26",
    "wolf-tooth-necklace": "#cfc6b0", "sword-necklace": "#b4b9c2", "crescent-necklace": "#b4b9c2", "triangle-necklace": "#b4b9c2", "eagle-necklace": "#b4b9c2", "rune-necklace": "#77736c", "ring-necklace": "#c29a45", "horn-necklace": "#5a4c3c", "hexagram-necklace": "#b4b9c2", "bat-necklace": "#5b5e64",
    "pentagram-staff": "#b4b9c2", "great-cross-staff": "#c8b070", "bone-hand-staff": "#cbbf9f", "horned-skull-staff": "#8b8e94", "twisted-root-staff": "#6b4a2e", "crystal-gem": "#7a5ac8", "orb-gem": "#b02a2a", "skull-gem": "#cbbf9f",
    "goat-skull-helmet": "#cbbf9f", "leather-helmet": "#6b4a30", "bishop-crown": "#b8a468", "bishop-mitre": "#d8cdb0", "straw-hat": "#a88c58", "inquisitor-hat": "#35302e", headscarf: "#6e2a24", "antler-headdress": "#5a4030", "eye-patch": "#3a2c22", "demon-mask": "#7a1f1a",
    "bishop-robe": "#d8d0c0", "bishop-coat": "#d8d0c0", "priest-coat": "#2e2a2a", "high-vampire-robe": "#7a1a1c", "high-vampire-coat": "#7a1a1c", "high-vampire-count-robe": "#7a1a1c", "high-vampire-count-coat": "#7a1a1c",
    "gourd-bottle": "#a07840", "grappling-hook": "#8a7452", "corset-dress": "#5a2a2a", "rib-breastplate": "#cbbf9f", "studded-leather-armour": "#5a4030", "short-boots": "#4a3426", "hide-boots": "#6a5038", "shroud-robe": "#a89c84", "leaf-robe": "#5c5a34", "bloodstained-cloak": "#6a5a48",
    "spine-whip-sword": "#cbbf9f", "fractured-phase-blade": "#7d7873", "censer-flail": "#8a6a40", "skull-heap-mace": "#bdb08f", "spine-and-skull-blade": "#cbbf9f", "inquisitors-handaxe": "#7f8288", "iron-shod-cudgel": "#77706a",
    swordbreaker: "#83858a", "jawbone-greatsword": "#cbbf9f", "executioners-crescent-axe": "#7d8086", "closed-hook-axe": "#7d8086", "jawbone-double-axe": "#cbbf9f", "branding-hammer": "#74382f", "reapers-bone-scythe": "#cbbf9f", "recurved-bone-blade": "#d8cfb8",
    "penitents-quarterstaff": "#77706a", "clerical-iron-staff": "#6c6e73", "bishops-serpent-cross-staff": "#a6a8ab", "archbishops-crown-staff": "#a08447",
    "chain-crystal": "#9db4dc", "oil-bottle": "#8a5a3a", "spell-essence-bottle": "#6a8fa0", "ash-jar": "#a08f78", "jobs-whirlwind": "#6c7078", "ice-bowl": "#b4d4e6", "brimstone-pendant": "#8a7a3c",
    "bull-and-barrels-pendant": "#8a7048", "pentagram-pendant": "#8b8e94", "crow-feather": "#3a3a44", "scrying-mirror": "#7a6238", "stuffed-owl": "#a88c68", "nailed-curse-doll": "#6a5844", "speared-curse-doll": "#5a4a4a",
    "bound-curse-doll": "#4a4038", "mass-lamp": "#a08a58", "reliquary-box": "#5a3a30", "scripture-scroll": "#c0ae88", shofar: "#a8946c", "portable-lyre": "#7a5434", "prophecy-tablet": "#8c877c",
    "blackthorn-branch": "#4a3c34", "oak-branch": "#6a5440", "rotten-branch": "#5c5044", "poison-bottle": "#4f6a42", "embalmed-head": "#a89878", "carried-urn": "#6a6560", "incorrupt-shin": "#e8dcd4",
    "bone-lantern": "#cbbf9f", "skull-pendant": "#cbbf9f", "void-box": "#4c4c56", "void-pyramid": "#4c4c56", "demon-hunters-bow": "#5a4636", "knight-order-robe": "#cdc6b6", "alchemists-apron": "#8a6444",
    backpack: "#8a7454", "grey-visitor-helmet": "#8a8d8c", "burial-shroud-coat": "#a89c84", "guillotine-breastplate": "#80603f", "all-seeing-eye-robe": "#b08d46",
    "wand-crystal-gem": "#7a5ac8", "wand-orb-gem": "#b02a2a", "wand-skull-gem": "#cbbf9f", "cursers-staff": "#a08a58", "obsidian-staff": "#484854", "hangmans-staff": "#9a8460", "foot-of-the-dead": "#cbbf9f", "soul-reaper": "#cbbf9f", "legion-river-staff": "#8f9a80", "hellgate-lock-staff": "#6c5a50",
    "dagon-staff": "#a08250", "dragon-head-staff": "#8a6a40", "jackal-hammer": "#5b5e64", "demon-great-axe": "#6a6a74", "astaroth-greatsword": "#8b8e94",
    "peasant-tunic": "#8a7658", "patched-shirt": "#9a8c74", "laced-shirt": "#b3a88f", "vest-and-shirt": "#b3a88f", "merchants-tunic": "#4c5a4e", "work-apron": "#8d8471", "peasant-dress": "#6b5a48", "apron-dress": "#54606a", "tavern-dress": "#c4b9a2", "ragged-tunic": "#6e6252",
    "linen-coif": "#c4b9a2", "felt-cap": "#5c4632", "flat-cap": "#4a4238", "farmers-straw-hat": "#a88c58", "liripipe-hood": "#4f5a44", "merchants-chaperon": "#6a3a30", wimple: "#c4b9a2", bonnet: "#b8ad96", "mail-hood": "#8b8e94",
    "patched-trousers": "#6b5a48", "loose-breeches": "#5c5040", "wrapped-trousers": "#94866c", "rolled-up-trousers": "#6b6252", "two-coloured-hose": "#7a3a30",
    turnshoes: "#5a4030", "work-boots": "#4a3a2c", "carved-clogs": "#9a7c54", "foot-wraps": "#94866c", "oil-lamp": "#77736c",
    censer: "#94713f", "soul-lantern": "#5b5a5c", chalice: "#94713f", handbell: "#94713f", astrolabe: "#94713f", hourglass: "#6d6a68", "prism-crystal": "#77609c", "reliquary-finger-cage": "#94713f", "bound-twig-cross": "#4a3b30", "stoppered-spell-jar": "#5f7a4e", "overflowing-chalice": "#9a9a9c", "fang-and-bone-fetish": "#cbbf9f" };
  const rowOf = (id) => ROWS.find((row) => row.layer === NV.EQUIPMENT[id].layer && NV.EQUIPMENT[id].slots.includes(row.slot));
  // The colours that are offered for an item.
  const tintsOf = (id) => (isCloth(id) ? CLOTHING_TINTS : rowOf(id)?.tints ?? HELD_TINTS);
  // The name of these colours in PALETTES, or one of "clothing" and "held".
  const paletteOf = (id) => Object.keys(PALETTES).find((name) => PALETTES[name] === tintsOf(id)) ?? (isCloth(id) ? "clothing" : "held");
  const usualTint = (id) => (id in USUAL ? USUAL[id] : SHIELD_OF_WOOD.test(id) || OF_WOOD.test(id) ? "#6a4a32" : isCloth(id) ? "#7a5a40" : id.startsWith("samurai-armour") ? "#3a3b42" : Object.keys(rowOf(id)?.tints ?? HELD_TINTS)[0]);

  Object.assign(NV, { NONE, TYPES, BUILDS, FACES, SKINS, HAIR_COLOURS, UNDERWEAR, EMBLEM_COLOURS, PALETTES, ALL_TINTS, ROWS, HANDS, HELD_GROUPS, HELD_TINTS, CLOTHING_TINTS, tintsOf, paletteOf, usualTint });
})((globalThis.NV ??= {}));
