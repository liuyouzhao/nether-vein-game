// Equipment slots, their Layers, and the kinds of equipment. Pure data.
((NV) => {
  // Layers of each Equipment slot, from the inside to the outside.
  // Hair is a replaceable part of the body, but it takes part in the head slot.
  const SLOTS = {
    head: { name: "Head", layers: ["hair", "headgear"] },
    torso: { name: "Torso", layers: ["shirt", "mail", "plate", "robe"] },
    legs: { name: "Legs", layers: ["shorts", "mail", "plate"] },
    feet: { name: "Feet", layers: ["footwear"] },
    back: { name: "Back", layers: ["cloak"] },
    mainHand: { name: "Main hand", layers: ["held"] },
    offHand: { name: "Off hand", layers: ["held"] },
  };

  // hide_lower_layers belongs to the kind of equipment. Players cannot change it.
  // It hides every inner Layer of the same slot, never another slot or the body.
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
    "full-helmet": kind("Full helmet", ["head"], "headgear", true),
    "wizard-hat": kind("Wizard hat", ["head"], "headgear"),
    shirt: kind("Shirt", ["torso"], "shirt"),
    "mail-shirt": kind("Mail shirt", ["torso"], "mail", true),
    "plate-armour": kind("Plate armour", ["torso"], "plate"),
    robe: kind("Robe", ["torso"], "robe", true),
    shorts: kind("Shorts", ["legs"], "shorts"),
    "mail-leggings": kind("Mail leggings", ["legs"], "mail", true),
    "plate-leggings": kind("Plate leggings", ["legs"], "plate"),
    boots: kind("Boots", ["feet"], "footwear"),
    shoes: kind("Shoes", ["feet"], "footwear"),
    cloak: kind("Cloak", ["back"], "cloak"),
    sword: kind("Sword", HANDS, "held"),
    rapier: kind("Rapier", HANDS, "held"),
    staff: kind("Staff", ["mainHand"], "held"),
    shield: kind("Shield", ["offHand"], "held"),
  };

  // The Hairstyles that a player can choose for each body type.
  const HAIRSTYLES = {
    male: { "short-hair": "Short", "medium-hair": "Medium", "wild-hair": "Long" },
    female: { "long-hair": "Long", ponytail: "Ponytail", bob: "Bob", "hime-cut": "Hime Cut", "pixie-cut": "Short" },
  };

  Object.assign(NV, { SLOTS, EQUIPMENT, HAIRSTYLES });
})((globalThis.NV ??= {}));
