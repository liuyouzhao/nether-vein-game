// The draw order of the paper doll: one list for each of the 8 Facings, from back to front. Pure data.
//
// Every step stands for pictures that always stay together, in the order of STEPS. A picture that must not cover
// something has a hole there. The holes are made when the picture is painted, and only depend on the body:
//   - cloak, hair, headgear and held items have two pictures: "behind" is whole, and the one in front has a hole
//     wherever the body is closer
//   - a thing at the waist has a hole where an arm is closer. Legs and clothes never make a hole in it
((NV) => {
  const STEPS = {
    behind: ["the pictures behind the body, in the order of BEHIND"],
    body: ["body", "underwear", "head", "beard", "socks and stockings", "trousers", "leg mail", "leg plate", "shoes and boots", "arms"],
    torso: ["shirt or dress and its trim", "mail", "coat or plate", "sleeves in front of a breastplate", "plates on the arms"],
    belt: ["the belt of the things at the waist"],
    waist: ["the thing at the waist and its fittings"],
    necklace: ["necklace"],
    cloak: ["cloak or robe", "emblem", "round shoulder plates"],
    cloakOver: ["the part of the cloak or robe in front of a thing at the waist"],
    head: ["mask", "hair", "horns of a mask", "headgear and its decoration"],
    offHand: ["held item of the Off hand"],
    mainHand: ["held item of the Main hand", "gem"],
  };

  // The thing at the waist hangs at the left hip. So it is before the clothes where the left side can be seen, and
  // behind the body everywhere else. The hand that is closer comes last.
  const STANDING = [
    /* 0 south-east */ ["behind", "waist", "body", "torso", "belt", "necklace", "cloak", "head", "offHand", "mainHand"],
    /* 1 south      */ ["behind", "body", "torso", "belt", "waist", "necklace", "cloak", "head", "mainHand", "offHand"],
    /* 2 south-west */ ["behind", "body", "torso", "belt", "waist", "necklace", "cloak", "head", "mainHand", "offHand"],
    /* 3 west       */ ["behind", "body", "torso", "belt", "waist", "necklace", "cloak", "head", "mainHand", "offHand"],
    /* 4 north-west */ ["behind", "necklace", "body", "torso", "belt", "waist", "cloak", "head", "mainHand", "offHand"],
    /* 5 north      */ ["behind", "waist", "necklace", "body", "torso", "belt", "cloak", "head", "offHand", "mainHand"],
    /* 6 north-east */ ["behind", "waist", "necklace", "body", "torso", "belt", "cloak", "head", "offHand", "mainHand"],
    /* 7 east       */ ["behind", "waist", "body", "torso", "belt", "necklace", "cloak", "head", "offHand", "mainHand"],
  ];
  // On its back, the front of a character can be seen in every Facing.
  const ON_ITS_BACK = [
    /* 0 south-east */ ["behind", "waist", "body", "torso", "belt", "necklace", "cloak", "head", "offHand", "mainHand"],
    /* 1 south      */ ["behind", "body", "torso", "belt", "waist", "necklace", "cloak", "head", "offHand", "mainHand"],
    /* 2 south-west */ ["behind", "body", "torso", "belt", "waist", "necklace", "cloak", "head", "mainHand", "offHand"],
    /* 3 west       */ ["behind", "body", "torso", "belt", "waist", "necklace", "cloak", "head", "mainHand", "offHand"],
    /* 4 north-west */ ["behind", "body", "torso", "belt", "waist", "necklace", "cloak", "head", "mainHand", "offHand"],
    /* 5 north      */ ["behind", "body", "torso", "belt", "waist", "necklace", "cloak", "head", "mainHand", "offHand"],
    /* 6 north-east */ ["behind", "waist", "body", "torso", "belt", "necklace", "cloak", "head", "offHand", "mainHand"],
    /* 7 east       */ ["behind", "waist", "body", "torso", "belt", "necklace", "cloak", "head", "offHand", "mainHand"],
  ];
  // On its front, the back can be seen in every Facing.
  const ON_ITS_FRONT = [
    /* 0 south-east */ ["behind", "waist", "necklace", "body", "torso", "belt", "cloak", "head", "offHand", "mainHand"],
    /* 1 south      */ ["behind", "waist", "necklace", "body", "torso", "belt", "cloak", "head", "offHand", "mainHand"],
    /* 2 south-west */ ["behind", "necklace", "body", "torso", "belt", "waist", "cloak", "head", "mainHand", "offHand"],
    /* 3 west       */ ["behind", "necklace", "body", "torso", "belt", "waist", "cloak", "head", "mainHand", "offHand"],
    /* 4 north-west */ ["behind", "necklace", "body", "torso", "belt", "waist", "cloak", "head", "mainHand", "offHand"],
    /* 5 north      */ ["behind", "waist", "necklace", "body", "torso", "belt", "cloak", "head", "mainHand", "offHand"],
    /* 6 north-east */ ["behind", "waist", "necklace", "body", "torso", "belt", "cloak", "head", "offHand", "mainHand"],
    /* 7 east       */ ["behind", "waist", "necklace", "body", "torso", "belt", "cloak", "head", "offHand", "mainHand"],
  ];
  // What is behind the body, from back to front. Where the front of a character can be seen, the cloak is behind the hair, and
  // where its back can be seen, it is before it. HELD_BELOW_CLOAK says which held items come before all of them, and the
  // others come after them.
  const CLOAK_FIRST = ["cloak", "headgear", "hair"], CLOAK_LAST = ["headgear", "hair", "cloak"];
  const BEHIND = {
    standing: [CLOAK_FIRST, CLOAK_FIRST, CLOAK_FIRST, CLOAK_FIRST, CLOAK_LAST, CLOAK_LAST, CLOAK_LAST, CLOAK_FIRST],
    onItsBack: Array(8).fill(CLOAK_FIRST),
    onItsFront: Array(8).fill(CLOAK_LAST),
  };
  // Where a helmet that hides the hair before the head shows only the picture of the hair behind the body.
  const ONLY_HAIR_BEHIND = { standing: [0, 1, 2], onItsBack: [0, 1, 2], onItsFront: [] };

  // Where a cloak or robe hides the thing at the waist completely, so that it is not drawn at all.
  const HIDDEN_BY_CLOAK = { standing: [5, 6], onItsBack: [], onItsFront: [0, 1, 5, 6, 7] };
  // Where the thing at the waist hangs between the inner side of a cloak or robe and its outer side: it comes after the cloak,
  // and then the part of the cloak that is in front of it comes again.
  const WAIST_IN_CLOAK = { standing: [1, 2, 3, 4], onItsBack: [], onItsFront: [] };

  // Where a held item has a hole behind a cloak or robe: a small piece of it that comes out in the middle of the cloak, away
  // from the rest of the item, is not drawn. This hole depends on both pictures, so it is made when they are shown.
  const HELD_HOLE_BEHIND_CLOAK = { standing: [0, 1, 2, 3, 4, 5, 6, 7], onItsBack: [0, 1, 2, 3, 4, 5, 6, 7], onItsFront: [0, 1, 2, 3, 4, 5, 6, 7] };

  // Where a cloak or robe lies over the item in the hand that is farther away, so that this item comes just before the cloak.
  // The item in the hand that is closer stays before the cloak.
  const HELD_BELOW_CLOAK = { mainHand: [3, 4, 5], offHand: [5, 6, 7] };
  // Where the item in a hand is closer than the thing at the waist. When this item is below the cloak, the thing at the waist comes
  // after it. So the thing has a hole wherever the item is.
  const HELD_BEFORE_WAIST = { mainHand: [1], offHand: [1, 2, 3, 4] };
  // While the left hand swings past the hip, a part of its item is in the picture behind the body, which comes before the thing at
  // the waist. Here this part is closer than the thing, too, so the thing also has a hole there. "all", or one letter for each
  // frame: "h" when the item is closer.
  const HELD_BACK_BEFORE_WAIST = {
    death: { "south-east": "-h------" },
    dodge: { "south-east": "-hh---h-", west: "---hhh--", "north-west": "---hh---", east: "-hh---hh" },
    falldown: { "south-east": "h-------", "north-west": "------h-", north: "------h-" },
    getUp: { "south-east": "------hh" },
    idlePeace: { "north-west": "all" },
    kicking: { "south-east": "-hhhhhh-", east: "h-----hh" },
    magicShoot: { "south-east": "------------hh--" },
    mainHandAttack: { "south-east": "--hhhhhhhh--------------", south: "-----------hh---------hh", east: "------hh----------------" },
    run: { "south-east": "hhhhhhhh--------", "north-west": "all", north: "---------hhhhhhh", "north-east": "h--------h----hh", east: "hh-------------h" },
    walkPeace: { "north-west": "-hhhhhhhh-------", north: "---h------------" },
  };
  // Animations in which the body turns, so that a hand is on another side of the cloak than usual. "below" the cloak or "above" it
  // in all frames, or one letter for each frame.
  const HELD_IN_ANIMATION = {
    death: { mainHand: { "south-west": "abbbbbbb", "north-east": "bbbbbbaa" }, offHand: { "south-east": "aaabbbaa", north: "bbbbbbaa", east: "abbbbbbb" } },
    dodge: { mainHand: { "north-east": "below" }, offHand: { east: "aaaabaaa" } },
    dodgeTwoHanded: { mainHand: { "north-east": "below" } },
    doubleHandParry: { mainHand: { "north-east": "below" } },
    falldown: { mainHand: { "south-west": "below", north: "bbbaaaaa", "north-east": "bbbaaaaa" }, offHand: { north: "bbbaaaaa" } },
    getUp: { mainHand: { "south-west": "bbbbaaaa", "north-east": "below" }, offHand: { "north-west": "abbbbbbb" } },
    hurt: { mainHand: { "north-east": "below" }, offHand: { "north-west": "below", east: "above" } },
    hurtTwoHanded: { mainHand: { "north-east": "below" } },
    idleBattle: { mainHand: { "north-east": "below" }, offHand: { "north-west": "below", east: "above" } },
    idleBattleTwoHanded: { mainHand: { "north-east": "below" } },
    kicking: { mainHand: { "north-east": "below" }, offHand: { "north-west": "below", east: "aabbbbaa" } },
    magicShoot: { mainHand: { "south-west": "aaaaaaaaaabbbbba", "north-east": "bbbbbbbbbbaaaabb", east: "baaaaaaaabbbbbbb" }, offHand: { "north-west": "below", east: "aaaaaaaaaabbbbaa" } },
    mainHandAttack: { mainHand: { "south-west": "aaaaaaaaaaaaaabbbbbbbbba", "north-east": "bbbbbaaaaaaabbbbaaaabbbb", east: "aaaaaaaaaaaabbbbbbbbaaaa" }, offHand: { "south-east": "aaaaaaaaaaaabbbbbbbbbbba", west: "aaaaaaaabbaaaaaaaaaaaaaa", "north-west": "bbbbbbabbbbaaaaaaaaaaaab", east: "aaaaaaaaaabbbbbbbbbbbbbb" } },
    offHandAttack: { mainHand: { "north-east": "below" }, offHand: { "north-west": "bbbbbbaaaaaaaaabbbbbbbbb", east: "above" } },
    offHandParry: { mainHand: { "north-east": "below" } },
    shieldBlock: { mainHand: { "north-east": "below" } },
    twoHandedAttack: { mainHand: { "north-east": "baaaaaaaaaaaaaabbbbbbbbb" } },
    walkBattle: { mainHand: { "north-east": "below" }, offHand: { "north-west": "below", east: "above" } },
    walkBattleTwoHanded: { mainHand: { "north-east": "below" } },
  };
  // A robe goes around the arms, so it can also cover what the closer hand holds: in "all" frames, or one letter for each frame,
  // c where the held item is covered. Every kind of held item has its own table, and a wand uses the one of the sword. A shield is
  // outside of the hand, so it has no table and stays before the robe. A cloak hangs behind the arms and does not cover the
  // closer hand.
  const HELD_IN_ROBE = {
    mainHand: {
      sword: {
        death: { south: "-----c--", "north-east": "-c--c---" },
        dodge: { "north-east": "--cc----" },
        idlePeace: { "north-east": "all", east: "all" },
        run: { "south-east": "--cccc----------", south: "----cc----------", "north-east": "all", east: "ccccccccc-------" },
        walkPeace: { "south-east": "---ccccc--ccccc-", "north-east": "all", east: "all" },
      },
      staff: {
        death: { "south-east": "----c-c-", south: "--cc-cc-", "north-east": "ccccc-cc", east: "c---c-c-" },
        dodge: { "south-east": "-c-----c", "north-east": "cccc-ccc", east: "cc-----c" },
        falldown: { south: "--cc----", "north-east": "ccc-----" },
        getUp: { "south-east": "-cc-----", "north-east": "ccc----c", east: "cc-----c" },
        hurt: { "north-east": "all" },
        idleBattle: { "north-east": "all", east: "cccc-ccc" },
        idlePeace: { south: "all", east: "all" },
        kicking: { "north-east": "cc----cc", east: "-------c" },
        magicShoot: { "south-east": "----------cc---c", "north-east": "ccccc----c---ccc", east: "c--------ccccccc" },
        mainHandAttack: { "south-east": "--------------ccccc-----", south: "----------------cccc----", "north-east": "cc----------cccc-cc-cccc", east: "c------------ccccccc----" },
        offHandAttack: { "north-east": "ccc-------cc------------", east: "c-----------------------" },
        offHandParry: { "north-east": "all", east: "all" },
        run: { "south-east": "--cccc--cc------", south: "----cc----------", "north-east": "-------cc-ccccc-", east: "----ccccc-c-ccc-" },
        shieldBlock: { "south-east": "c-c", "north-east": "all", east: "all" },
        walkBattle: { "north-east": "all", east: "cccc--------cc-c" },
        walkPeace: { "south-east": "---ccccc--ccccc-", south: "----cc----------", east: "ccccc-----ccccc-" },
      },
      "two-handed-sword": {
        death: { "south-east": "c---c---", south: "----ccc-", "north-east": "cc--c---", east: "---cc---" },
        dodgeTwoHanded: { "south-east": "--c--c--", "north-east": "all", east: "---c-c--" },
        doubleHandParry: { "north-east": "all" },
        hurtTwoHanded: { "south-east": "c---", "north-east": "cc--" },
        idleBattleTwoHanded: { "north-east": "all" },
        idlePeace: { "south-east": "all", "north-east": "all", east: "all" },
        kickingTwoHanded: { "north-east": "c------c" },
        run: { "south-east": "-cccccccc-------", south: "-cccccccc-------", "north-east": "all", east: "ccccccccc-------" },
        twoHandedAttack: { "north-east": "c---------------c-cc----" },
        walkBattleTwoHanded: { "north-east": "all" },
        walkPeace: { "south-east": "---ccccccccccccc", "north-east": "all", east: "ccccccc-cccccccc" },
      },
    },
    offHand: {
      sword: {
        death: { "north-west": "--c-c---" },
        dodge: { west: "--c---c-", "north-west": "-c----c-" },
        getUp: { south: "c-------", "south-west": "c-------", west: "c-------", "north-west": "cc------" },
        hurt: { "north-west": "c-c-" },
        idlePeace: { west: "all", "north-west": "all" },
        kicking: { "north-west": "--c--c--" },
        mainHandAttack: { west: "------cccc--------------", "north-west": "----cccccc--------------" },
        offHandAttack: { west: "-c----------------------", "north-west": "-c----------------------" },
        run: { south: "------------cc--", "south-west": "----------ccccc-", west: "c-------cccccccc", "north-west": "all" },
        walkPeace: { "south-west": "--cccc-----ccccc", west: "all", "north-west": "all" },
      },
      censer: {
        death: { "north-west": "--ccc---" },
        dodge: { south: "--c-----", "south-west": "--cc-c--", west: "--c--c--", "north-west": "-c-c--c-" },
        getUp: { "south-east": "all", south: "c-------", "south-west": "c-------", west: "c-------", "north-west": "cc------" },
        hurt: { "north-west": "ccc-" },
        idlePeace: { west: "all", "north-west": "all" },
        kicking: { west: "------c-", "north-west": "--cccc--" },
        magicShoot: { west: "--------c-------" },
        mainHandAttack: { "south-west": "------ccccc-------------", west: "--ccccccccc-------------", "north-west": "----ccccccc-------------" },
        run: { south: "cc-----c--cccc--", west: "cccccccccc---ccc", "north-west": "all" },
        walkBattle: { west: "-----ccccccc----" },
        walkPeace: { "south-west": "ccccccc--------c", west: "cccccccc-cc---cc", "north-west": "all" },
      },
      bow: {
        death: { south: "----c---", "south-west": "c---c---", west: "ccc-c---", "north-west": "ccccc---" },
        dodge: { south: "---c----", "south-west": "all", west: "all", "north-west": "all" },
        falldown: { south: "----c--c", west: "cc------", "north-west": "ccc-----" },
        getUp: { south: "cc------", "south-west": "cc------", west: "-cc-----", "north-west": "cccc----" },
        hurt: { "south-west": "-c--", west: "cc-c", "north-west": "all" },
        idleBattle: { "south-west": "all", west: "all", "north-west": "all" },
        idlePeace: { south: "all", west: "all" },
        kicking: { "south-west": "cc----cc", west: "-ccc-ccc", "north-west": "c-cccccc" },
        run: { south: "-------cccc-ccc-", "south-west": "ccc--c-cc-ccccc-", west: "cccccc-----ccccc", "north-west": "cccccc---------c" },
        walkBattle: { "south-west": "cccccccccccc--cc", west: "all", "north-west": "cccccc--c-cccccc" },
        walkPeace: { "south-west": "--cccc-----ccccc", west: "all" },
      },
    },
  };
  // Where one shape of an item in the Off hand differs from the table of its kind: "all" and c as above, and "none" or a
  // where it is not covered. Such a row counts alone. The shapes are in equipment.js. A bow is always one of its own.
  const SHAPE_IN_ROBE = {
    bow: {
      death: { east: "aaaccccc", "south-east": "none" },
      falldown: { "south-east": "all" },
      getUp: { "south-east": "ccaaaaaa" },
      hurt: { "south-west": "all" },
      kicking: { east: "none" },
    },
    upright: {
      dodge: { south: "none", "south-west": "none" },
      mainHandAttack: { "south-west": "none" },
      run: { south: "caaaaaaacccccccc", "south-west": "ccaaaaaacccccccc", west: "all" },
      walkPeace: { "south-west": "aacccccaaaaaaaaa" },
    },
    wide: {
      dodge: { south: "ccccaaaa" },
      getUp: { "south-east": "all" },
      idlePeace: { "south-west": "all" },
      magicShoot: { east: "none" },
      run: { south: "aaaaaaaaaacccaaa", "south-west": "none", west: "cccccccccaaaaccc" },
    },
  };
  // Whether a held item comes before the cloak or robe, and is covered by it.
  function heldBelowCloak(hand, facing, stance) {
    const shape = hand === "offHand" && stance.robe && SHAPE_IN_ROBE[stance.shape ?? stance.held?.offHand]?.[stance.animation]?.[NV.FACINGS[facing]];
    if (shape) return shape === "all" || shape[stance.frame] === "c";
    const kind = stance.held?.[hand] === "wand" ? "sword" : stance.held?.[hand];
    const covered = stance.robe && HELD_IN_ROBE[hand]?.[kind]?.[stance.animation]?.[NV.FACINGS[facing]];
    if (covered && (covered === "all" || covered[stance.frame] === "c")) return true;
    const own = HELD_IN_ANIMATION[stance.animation]?.[hand]?.[NV.FACINGS[facing]];
    if (own) return own === "below" || (own !== "above" && own[stance.frame] === "b");
    return HELD_BELOW_CLOAK[hand].includes(placeOf(facing, stance).own);
  }

  // The hole in a robe beside the body, for each Facing: how far the robe may be behind the edge of the body and is still
  // drawn. Clothes are wider than the body there. From the side and from behind, the robe is before all of them.
  const ROBE_ROOM = [5, 5, 5, 9, 9, 9, 9, 9];

  const ORDERS = { standing: STANDING, onItsBack: ON_ITS_BACK, onItsFront: ON_ITS_FRONT }, LYING = 0.8;
  // fall is how far the body has fallen, in radians: to its back, or to its front when it is negative. turned is how far
  // the body is turned to the right, as in Bow Shoot: then the Facing of the body counts.
  const placeOf = (facing, { fall = 0, turned = 0 }) => {
    const way = fall > LYING ? "onItsBack" : fall < -LYING ? "onItsFront" : "standing", own = (facing + Math.round(turned / (Math.PI / 4)) + 8) % 8;
    return { way, own };
  };
  function drawOrder(facing, stance = {}) {
    const { way, own } = placeOf(facing, stance);
    const order = ORDERS[way][own].filter((step) => !(step === "waist" && stance.cloak && HIDDEN_BY_CLOAK[way].includes(own)));
    if (!stance.cloak) return order;
    const below = (step) => step in HELD_BELOW_CLOAK && heldBelowCloak(step, facing, stance);
    const inside = waistInCloak(facing, stance);
    return order.flatMap((step) => (step === "cloak" ? [...order.filter(below), step, ...(inside ? ["waist", "cloakOver"] : [])] : below(step) || (inside && step === "waist") ? [] : [step]));
  }
  const waistInCloak = (facing, stance) => { const { way, own } = placeOf(facing, stance); return WAIST_IN_CLOAK[way].includes(own); };
  const heldBeforeWaist = (hand, facing, stance) => HELD_BEFORE_WAIST[hand].includes(placeOf(facing, stance).own);
  const heldBackBeforeWaist = (facing, { animation, frame }) => { const row = HELD_BACK_BEFORE_WAIST[animation]?.[NV.FACINGS[facing]]; return row === "all" || row?.[frame] === "h"; };
  const heldHoleBehindCloak = (facing, stance) => { const { way, own } = placeOf(facing, stance); return HELD_HOLE_BEHIND_CLOAK[way].includes(own); };
  // The hole in the front picture of a held item beside the body, for each Facing: up to this distance from the body, it is
  // only drawn where it is closer than the body. A wide cloak covers it there. Without a cloak nothing is missing, because
  // the picture behind the body is whole.
  const HELD_ROOM = { standing: [5, 5, 5, 16, 16, 16, 16, 16], onItsBack: Array(8).fill(5), onItsFront: Array(8).fill(16) };
  const heldRoom = (facing, stance = {}) => { const { way, own } = placeOf(facing, stance); return HELD_ROOM[way][own]; };
  const behindOrder = (facing, stance = {}) => { const { way, own } = placeOf(facing, stance); const hands = ["mainHand", "offHand"], below = (hand) => heldBelowCloak(hand, facing, stance); return [...hands.filter(below), ...BEHIND[way][own], ...hands.filter((hand) => !below(hand))]; };
  const onlyHairBehind = (facing, stance = {}) => { const { way, own } = placeOf(facing, stance); return ONLY_HAIR_BEHIND[way].includes(own); };
  Object.assign(NV, { heldBelowCloak, heldBeforeWaist, heldBackBeforeWaist, heldRoom, behindOrder, onlyHairBehind, heldHoleBehindCloak, ROBE_ROOM, WAIST_IN_CLOAK, waistInCloak, DRAW_ORDERS: ORDERS, DRAW_STEPS: STEPS, DRAW_TABLES: { BEHIND, ONLY_HAIR_BEHIND, HELD_HOLE_BEHIND_CLOAK, HELD_BELOW_CLOAK, HELD_BEFORE_WAIST, HELD_BACK_BEFORE_WAIST, HELD_IN_ANIMATION, HELD_IN_ROBE, SHAPE_IN_ROBE }, HIDDEN_BY_CLOAK, drawOrder });
})((globalThis.NV ??= {}));
