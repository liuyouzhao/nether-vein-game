// What headgear and masks hide. Pure data: whoever shows a figure asks hiddenParts() and does not draw what is hidden.
// A new rule is a new line here, and never code somewhere else.
//
//   worn   the headgear or masks that hide something
//   hair   what they hide of the hair: "all", "front" (only the hair behind the head stays), "back"
//          (only the hair on the head and beside the face stays) or "top" (only the lower
//          part of tied hair stays; such a Hairstyle has a picture of its own for it)
//   only   the hairstyles that this line is about. Without it, it is about all of them
//   beard, mask   true if they hide it
//
// Without a rule everything is drawn, and the picture of the headgear covers the hair below it.
((NV) => {
  const HELMETS = ["open-helmet", "full-helmet", "round-helmet", "nasal-helmet", "knight-helmet", "great-helm", "greek-helmet", "samurai-helmet", "skull-helmet"];
  const HATS = ["round-hat", "pointed-hat", "wizard-hat"], HOODS = ["wizard-hood", "monk-hood", "nun-veil", "wanderer-hood"], ANIMAL_HEADS = ["wolf-head", "bear-head"];
  // Everything on the head except the circlets, which hide nothing.
  const COVERS = [...HELMETS, ...HATS, ...HOODS, ...ANIMAL_HEADS, "plague-mask"];
  const HIDDEN_PARTS = [
    // The whole face is covered.
    { worn: ["knight-helmet", "great-helm", "plague-mask"], hair: "all", beard: true, mask: true },
    { worn: ["greek-helmet"], hair: "front" },
    { worn: ["metal-mask"], beard: true },
    // The tail stands up, and would go through everything on the head.
    { worn: COVERS, only: ["samurai-tail"], hair: "all" },
    { worn: HOODS, hair: "back" },
    // Tied hair begins high on the head, and would go through the neck guard there.
    { worn: ["samurai-helmet"], only: ["high-ponytail", "twin-tails"], hair: "top" },
  ];
  // What hides more comes first.
  const MORE = ["all", "front", "back", "top"];
  // worn is a list of all equipment of the figure. When several rules are about the same hair, the one that hides more counts.
  function hiddenParts(worn, hairstyle) {
    const rules = HIDDEN_PARTS.filter((rule) => rule.worn.some((id) => worn.includes(id)) && (!rule.only || rule.only.includes(hairstyle))), hair = MORE.find((much) => rules.some((rule) => rule.hair === much)) ?? null;
    return { hair, beard: rules.some((rule) => rule.beard), mask: rules.some((rule) => rule.mask) };
  }
  Object.assign(NV, { HELMETS, HIDDEN_PARTS, hiddenParts });
})((globalThis.NV ??= {}));
