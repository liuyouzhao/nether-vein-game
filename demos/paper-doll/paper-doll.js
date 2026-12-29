// Paper Doll. Decides which Layers of a character are visible and in which
// order they are drawn. It never draws anything itself: compose() returns a
// description of the figure for the render system.
((NV) => {
  const { SLOTS, EQUIPMENT, ANIMATIONS, FACINGS, FRAME_COUNT } = NV;

  class PaperDoll {
    // body: { type: "male" | "female", skin, build, face }. build and face are optional.
    constructor(body) {
      this.body = body;
      this.emblem = null; // { id, tint }: the emblem of the Party. It is on the cloak.
      this.worn = {}; // worn[slot][layer] = { id, tint, off }
      for (const slot in SLOTS) this.worn[slot] = {};
    }

    // Puts an item on its Layer and replaces what was there.
    wear(slot, id, tint = null) {
      const kind = EQUIPMENT[id];
      if (!kind) throw new Error("Unknown equipment: " + id);
      if (!kind.slots.includes(slot)) throw new Error(kind.name + " does not fit the slot " + slot);
      this.worn[slot][kind.layer] = { id, tint };
      return this;
    }
    remove(slot, layer) {
      delete this.worn[slot][layer];
    }
    // Switches the picture of a worn item on or off. An item that is off is drawn
    // as if it was not worn, so its hide_lower_layers does not work either.
    setShown(slot, layer, shown) {
      this.worn[slot][layer].off = !shown;
    }

    // Everything worn, from the inside to the outside of each slot. hiddenBy is
    // the item whose hide_lower_layers hides this one, or null when it is visible.
    layers() {
      const out = [];
      for (const slot in SLOTS) {
        let hiddenBy = null;
        const found = [];
        for (const layer of [...SLOTS[slot].layers].reverse()) {
          const item = this.worn[slot][layer];
          if (!item) continue;
          found.unshift({ slot, layer, ...item, hiddenBy });
          if (!item.off && !hiddenBy && EQUIPMENT[item.id].hide_lower_layers) hiddenBy = item.id;
        }
        out.push(...found);
      }
      return out;
    }
  }

  // Which side of the body faces the viewer, for each Facing.
  const CLOAK_IN_FRONT = [4, 5, 6];
  // Where a held item is, for each Facing:
  //   front   in front of the whole character
  //   arm     in front of the arm that holds it, but behind the rest of the
  //           character, because this arm is on the far side of the body
  //   behind  behind the whole character
  const HELD_PLACE = {
    mainHand: ["front", "front", "front", "arm", "behind", "behind", "front", "front"],
    offHand: ["front", "front", "front", "front", "front", "behind", "behind", "arm"],
  };

  // Slots from back to front. "body" is the character without equipment.
  function slotOrder(facing, animation, frame) {
    // A dead character lies on its cloak.
    const lying = NV.isLying(animation, frame);
    const cloakInFront = CLOAK_IN_FRONT.includes(facing) && !lying;
    const held = (place) => Object.keys(HELD_PLACE).filter((slot) => HELD_PLACE[slot][facing] === place);
    return [
      ...held("behind"),
      ...(cloakInFront ? [] : ["back"]),
      ...held("arm"),
      "body",
      "legs",
      "feet",
      "torso",
      ...(cloakInFront ? ["back"] : []),
      "head",
      ...held("front"),
    ];
  }

  // state: { facing, animation, frame, at, scale, attackHand }
  // The layers of the result are sorted from back to front. A layer names its
  // art, and the render adapter knows how that art looks. A held item also has
  // its place: with "arm", the adapter must draw the arm that holds it first.
  function compose(doll, { facing, animation, frame, at = { x: 0, y: 0 }, scale = 1, attackHand = "mainHand" }) {
    if (!FACINGS[facing]) throw new Error("Unknown facing: " + facing);
    if (!ANIMATIONS[animation]) throw new Error("Unknown animation: " + animation);
    if (!(Number.isInteger(frame) && frame >= 0 && frame < FRAME_COUNT)) throw new Error("Unknown frame: " + frame);
    const visible = doll.layers().filter((l) => !l.off && !l.hiddenBy);
    const layers = slotOrder(facing, animation, frame).flatMap((slot) =>
      slot === "body"
        ? [{ slot, art: "body", tint: doll.body.skin }]
        : visible.filter((l) => l.slot === slot).map((l) => ({ slot, art: l.id, tint: l.tint, place: HELD_PLACE[slot]?.[facing] })),
    );
    const emblem = visible.some((l) => EQUIPMENT[l.id].shows_emblem) ? doll.emblem : null;
    return { kind: "figure", at, scale, facing, animation, frame, attackHand, bodyType: doll.body.type, build: doll.body.build ?? "standard", face: doll.body.face ?? "face-1", emblem, layers };
  }

  Object.assign(NV, { PaperDoll, compose });
})((globalThis.NV ??= {}));
