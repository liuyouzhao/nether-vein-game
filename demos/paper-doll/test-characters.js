// Hard-coded characters for testing. There is no equipment system yet, so this
// equipment only changes how a character looks.
((NV) => {
  const { PaperDoll } = NV;

  function knight(body, hair, tint) {
    return new PaperDoll(body)
      .wear("head", "short-hair", hair)
      .wear("head", "full-helmet", tint)
      .wear("torso", "shirt", "#d9cdb4")
      .wear("torso", "mail-shirt")
      .wear("torso", "plate-armour", tint)
      .wear("legs", "shorts", "#7b6a55")
      .wear("legs", "mail-leggings")
      .wear("legs", "plate-leggings", tint)
      .wear("feet", "boots", "#5a4034")
      .wear("back", "cloak", tint)
      .wear("mainHand", "sword")
      .wear("offHand", "shield", tint);
  }

  const TEST_CHARACTERS = {
    hero: { name: "Hero", create: () => knight({ type: "male", skin: "#e8b991" }, "#5b3a26", "#b03a40") },
    warrior: { name: "Bram", create: () => knight({ type: "male", skin: "#c98f67" }, "#2b2226", "#1f7f8c") },
    mage: {
      name: "Elara",
      create: () =>
        new PaperDoll({ type: "female", skin: "#f0c8a2" })
          .wear("head", "long-hair", "#b5572f")
          .wear("head", "wizard-hat", "#4a3a8c")
          .wear("torso", "shirt", "#d9cdb4")
          .wear("torso", "mail-shirt")
          .wear("torso", "robe", "#4a3a8c")
          .wear("legs", "shorts", "#7b6a55")
          .wear("legs", "mail-leggings")
          .wear("feet", "shoes", "#6b4630")
          .wear("mainHand", "staff", "#8fd4ff")
          .wear("offHand", "rapier"),
    },
  };

  Object.assign(NV, { TEST_CHARACTERS });
})((globalThis.NV ??= {}));
