// Equipment slots, their Layers, and the kinds of equipment. Pure data.
((NV) => {
  // Layers of each Equipment slot, from the inside to the outside.
  // Hair and beard are replaceable parts of the body, but they take part in the
  // head slot.
  const SLOTS = {
    head: { name: "Head", layers: ["hair", "beard", "headgear"] },
    torso: { name: "Torso", layers: ["shirt", "mail", "plate", "robe"] },
    legs: { name: "Legs", layers: ["shorts", "mail", "plate"] },
    feet: { name: "Feet", layers: ["footwear"] },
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
  const kind = (name, slots, layer, hide_lower_layers = false) => ({ name, slots, layer, hide_lower_layers });
  const HANDS = ["mainHand", "offHand"];
  const EQUIPMENT = {
    "short-hair": kind("Short hair", ["head"], "hair"),
    "long-hair": kind("Long hair", ["head"], "hair"),
    // Only the Real adapter draws these.
    "medium-hair": kind("Medium hair", ["head"], "hair"),
    "wild-hair": kind("Wild hair", ["head"], "hair"),
    ponytail: kind("Ponytail", ["head"], "hair"),
    bob: kind("Bob", ["head"], "hair"),
    "hime-cut": kind("Hime cut", ["head"], "hair"),
    "pixie-cut": kind("Pixie cut", ["head"], "hair"),
    stubble: kind("Stubble", ["head"], "beard"),
    "side-whiskers": kind("Side whiskers", ["head"], "beard"),
    "full-beard": kind("Full beard", ["head"], "beard"),
    "full-helmet": kind("Full helmet", ["head"], "headgear", true),
    "wizard-hat": kind("Wizard hat", ["head"], "headgear"),
    shirt: kind("Long-Sleeved Shirt", ["torso"], "shirt"),
    // Only the Real adapter draws these two, and the trousers.
    "short-sleeved-shirt": kind("Short-Sleeved Shirt", ["torso"], "shirt"),
    "cropped-shirt": kind("Cropped Shirt", ["torso"], "shirt"),
    "mail-shirt": kind("Mail Shirt", ["torso"], "mail", true),
    // Only the Real adapter draws the breastplate.
    breastplate: kind("Breastplate", ["torso"], "plate"),
    "plate-armour": { ...kind("Full Plate", ["torso"], "plate"), extra_images: [{ art: "plate-shoulders", name: "Shoulders", above_cloak: true }] },
    // Only the Real adapter draws Samurai Armour and Samurai Leggings. Their
    // cords have their own colour.
    "samurai-armour": { ...kind("Samurai Armour", ["torso"], "plate"), extra_images: [{ art: "samurai-cords", name: "Cords", tint: "#8e2b22" }] },
    robe: kind("Robe", ["torso"], "robe", true),
    shorts: kind("Shorts", ["legs"], "shorts"),
    trousers: kind("Trousers", ["legs"], "shorts"),
    "mail-leggings": kind("Mail Leggings", ["legs"], "mail", true),
    "plate-leggings": kind("Plate Leggings", ["legs"], "plate", true),
    "samurai-leggings": { ...kind("Samurai Leggings", ["legs"], "plate"), extra_images: [{ art: "samurai-leggings-cords", name: "Cords", tint: "#8e2b22" }] },
    boots: kind("Boots", ["feet"], "footwear"),
    shoes: kind("Shoes", ["feet"], "footwear"),
    // The emblem of the Party is only on linen cloaks.
    cloak: { ...kind("Long Cloak", ["back"], "cloak"), shows_emblem: true },
    // Only the Real adapter draws these two.
    "short-cloak": { ...kind("Short Cloak", ["back"], "cloak"), shows_emblem: true },
    "fur-cloak": kind("Fur Cloak", ["back"], "cloak"),
    sword: kind("Short Sword", HANDS, "held"),
    // Only the Real adapter draws these two. The Off hand helps with the sword
    // while it strikes, and the Main hand draws the bow.
    "two-handed-sword": kind("Two-Handed Sword", ["mainHand"], "held"),
    bow: kind("Bow", ["offHand"], "held"),
    rapier: kind("Rapier", HANDS, "held"),
    staff: kind("Staff", ["mainHand"], "held"),
    shield: kind("Shield", ["offHand"], "held"),
  };

  // The Hairstyles that a player can choose for each body type.
  const HAIRSTYLES = {
    male: { "short-hair": "Short", "medium-hair": "Medium", "wild-hair": "Long" },
    female: { "long-hair": "Long", ponytail: "Ponytail", bob: "Bob", "hime-cut": "Hime Cut", "pixie-cut": "Short" },
  };

  // Only for men. A beard has the colour of the hair.
  const BEARDS = { "full-beard": "Full Beard", stubble: "Stubble", "side-whiskers": "Side Whiskers" };

  Object.assign(NV, { SLOTS, EQUIPMENT, HAIRSTYLES, BEARDS });
})((globalThis.NV ??= {}));
