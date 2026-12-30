// Equipment slots, their Layers, and the kinds of equipment. Pure data.
((NV) => {
  // Layers of each Equipment slot, from the inside to the outside.
  // Hair and beard are replaceable parts of the body, but they take part in the
  // head slot.
  const SLOTS = {
    head: { name: "Head", layers: ["hair", "beard", "headgear"] },
    torso: { name: "Torso", layers: ["shirt", "mail", "plate", "robe"] },
    legs: { name: "Legs", layers: ["stockings", "shorts", "mail", "plate"] },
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
  //
  // body_type: only this body type can wear it. Without it, everybody can.
  // opacity: from 0 to 1, for thin cloth that shows the skin below it.
  const kind = (name, slots, layer, hide_lower_layers = false) => ({ name, slots, layer, hide_lower_layers });
  const female = (...args) => ({ ...kind(...args), body_type: "female" });
  // Round shoulders belong to every Full Plate.
  const fullPlate = (item) => ({ ...item, extra_images: [{ art: "plate-shoulders", name: "Shoulders", above_cloak: true }] });
  const HANDS = ["mainHand", "offHand"];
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
    // Only the Real adapter draws Samurai Armour and Samurai Leggings. Their
    // cords have their own colour.
    "samurai-armour": { ...kind("Samurai Armour", ["torso"], "plate"), extra_images: [{ art: "samurai-cords", name: "Cords", tint: "#8e2b22" }] },
    robe: kind("Robe", ["torso"], "robe", true),
    // Only the Real adapter draws socks and stockings.
    "long-socks": kind("Long Socks", ["legs"], "stockings"),
    "sheer-stockings": { ...female("Sheer Stockings", ["legs"], "stockings"), opacity: 0.55 },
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
    male: { "short-hair": "Short", "medium-hair": "Medium", "wild-hair": "Long", "samurai-tail": "Samurai Tail", ranger: "Ranger", elven: "Elven" },
    female: {
      "long-hair": "Long", bob: "Bob", "hime-cut": "Hime Cut", "pixie-cut": "Short", "twin-tails": "Twin Tails", "high-ponytail": "High Ponytail", "low-ponytail": "Low Ponytail",
      "soft-waves": "Soft Waves", "half-up": "Half-Up", "fringe-waves": "Fringe Waves", "feather-cut": "Feather Cut", "wolf-cut": "Wolf Cut", "side-part-waves": "Side-Part Waves",
    },
  };

  // Only for men. A beard has the colour of the hair.
  const BEARDS = { "full-beard": "Full Beard", stubble: "Stubble", "side-whiskers": "Side Whiskers" };

  Object.assign(NV, { SLOTS, EQUIPMENT, HAIRSTYLES, BEARDS });
})((globalThis.NV ??= {}));
