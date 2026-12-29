// Party. A Party has members and a stash. It has at most one living playable member, and
// it stays when members die. Which Party a character belongs to is only saved here.
((NV) => {
  const { ItemCollection, newId } = NV;

  class Party {
    constructor({ id = newId("party"), name, members = [], stash } = {}) {
      this.id = id;
      this.name = name;
      this.members = [...members]; // Character ids, also of the dead.
      this.stash = structuredClone({ itemIds: [], gold: 0, ...stash });
    }
    toData() {
      return structuredClone({ ...this });
    }
  }

  // All Characters and Parties of the player, and the items they own. The rules for more
  // than one character are here.
  class Roster {
    characters = new Map();
    parties = new Map();
    items = new ItemCollection();

    addParty(party) {
      this.parties.set(party.id, party);
      return party;
    }
    // Without a Party, the character gets a new one.
    addCharacter(character, party = this.addParty(new Party({ name: character.profile.name + "'s Party" }))) {
      if (this.characters.has(character.id)) throw new Error("This character already exists: " + character.profile.name);
      if (character.type === "playable" && character.alive && this.playableOf(party)) throw new Error("This Party already has a playable character");
      this.characters.set(character.id, character);
      party.members.push(character.id);
      return character;
    }

    membersOf(party) {
      return party.members.map((id) => this.characters.get(id));
    }
    partyOf(character) {
      return [...this.parties.values()].find((party) => party.members.includes(character.id));
    }
    playableOf(party) {
      return this.membersOf(party).find((c) => c.alive && c.type === "playable") ?? null;
    }
    isAlive(party) {
      return this.membersOf(party).some((c) => c.alive);
    }
    canEnterGame(party) {
      return this.playableOf(party) !== null;
    }

    // The character takes everything along. A second playable one becomes non-playable.
    move(character, party) {
      this.#mustLive(character);
      const from = this.partyOf(character);
      if (from === party) throw new Error(character.profile.name + " is already in this Party");
      if (this.playableOf(party)) character.type = "nonPlayable";
      from.members = from.members.filter((id) => id !== character.id);
      party.members.push(character.id);
    }
    // Makes a member playable when the Party has no living playable one.
    promote(character) {
      this.#mustLive(character);
      if (this.playableOf(this.partyOf(character))) throw new Error("This Party already has a playable character");
      character.type = "playable";
    }

    // Death is permanent. When the playable character dies and somebody else of the Party
    // lives, the items go to the stash. Every other body stays where it is.
    kill(character, { gameId, depth, time }) {
      this.#mustLive(character);
      character.death = { gameId, depth, time, body: "lying" };
      character.state.buffs = [];
      const party = this.partyOf(character);
      if (character.type === "playable" && this.isAlive(party)) this.#bury(character, (all) => this.#store(party, all));
    }
    // Somebody takes everything from a body. The body disappears, and there is a grave.
    takeFromBody(dead, taker) {
      this.#mustLive(taker);
      if (dead.death?.body !== "lying") throw new Error("There is no body");
      this.#bury(dead, (all) => taker.receive(all));
    }

    // ---- Stash ----
    toStash(character, itemId) {
      if (!character.ownedIds().includes(itemId)) throw new Error(character.profile.name + " does not own this item");
      character.release(itemId);
      this.#store(this.partyOf(character), { itemIds: [itemId], gold: 0 });
    }
    fromStash(character, itemId) {
      this.#mustLive(character);
      const { stash } = this.partyOf(character);
      if (!stash.itemIds.includes(itemId)) throw new Error("This item is not in the stash");
      stash.itemIds = stash.itemIds.filter((id) => id !== itemId);
      character.receive({ itemIds: [itemId] });
    }

    #store(party, { itemIds, gold }) {
      party.stash.itemIds.push(...itemIds);
      party.stash.gold += gold;
    }
    #bury(character, give) {
      give(character.releaseAll());
      character.death.body = "buried";
    }
    #mustLive(character) {
      if (!character.alive) throw new Error(character.profile.name + " is dead");
    }
  }

  Object.assign(NV, { Party, Roster });
})((globalThis.NV ??= {}));
