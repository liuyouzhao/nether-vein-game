// A character as it is saved in a file, and how it becomes a Paper Doll and plays its Animations.
//
// character: { name, title, type, build, face, hairstyle, beard, skin, hair, underwear, emblem, mainHand, offHand, worn, tints,
// partTints }. worn is { "slot-layer": id }, and tints has the chosen colours under the same keys and under the names of the
// hands. partTints has those of other pictures of an item. What is not there has its usual colour. "none" stands for nothing.
((NV) => {
  const { NONE, ROWS, ANIMATIONS, PaperDoll, canPlay, heldLike, usualTint } = NV;

  // The colour of a row or a hand: the chosen one, or the usual one for this item.
  const tintOf = (character, key, id) => character.tints[key] ?? usualTint(id);
  const holding = ({ mainHand, offHand }) => ({ mainHand: mainHand === NONE ? null : mainHand, offHand: offHand === NONE ? null : offHand });
  // What the hands hold, for the rules of the Animations. An arrow is no weapon.
  const heldKinds = (character) => Object.fromEntries(Object.entries(holding(character)).map(([hand, id]) => [hand, id === "arrow" || !id ? null : heldLike(id, hand)]));
  // The Animation that is played with these weapons: some have a version for two-handed weapons.
  function animationOf(animation, held) {
    const { twoHanded } = ANIMATIONS[animation];
    return twoHanded && canPlay(twoHanded, held) ? twoHanded : animation;
  }

  function dollOf(character) {
    const { type, build, face, skin, underwear, hairstyle, beard, hair, worn, partTints, emblem } = character;
    const doll = new PaperDoll({ type, build, face, skin, underwear });
    for (const id of [hairstyle, beard]) if (id !== NONE) doll.wear("head", id, hair);
    for (const { key, slot } of ROWS) if (key in worn) doll.wear(slot, worn[key], tintOf(character, key, worn[key]), partTints);
    for (const [hand, id] of Object.entries(holding(character))) if (id) doll.wear(hand, id, tintOf(character, hand, id), partTints);
    if (emblem !== NONE) doll.emblem = { id: "wolf", tint: emblem };
    return doll;
  }

  Object.assign(NV, { tintOf, holding, heldKinds, animationOf, dollOf });
})((globalThis.NV ??= {}));
