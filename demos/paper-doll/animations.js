// Animations and Facings. Pure data and timing, no drawing.
// Every Animation has its own number of frames for each of the 8 Facings. Frames are only for
// display: damage and movement never depend on them.
((NV) => {
  // World octants, as in Movement / Collision.
  const FACINGS = ["south-east", "south", "south-west", "west", "north-west", "north", "north-east", "east"];

  // ---- Ways to play an Animation ----
  // A list of [frame counted from 1, milliseconds]. Frames can be left out or come again. Without
  // such a list, all frames take the same time.
  const frames = (from, to, time) => Array.from({ length: to - from + 1 }, (_, i) => [from + i, time]);
  // The deeper a blow is, the more frames are left out on the way down. It hits in frame 5, 7 or 9.
  const BLOW = {
    Light: [[1, 45], [2, 45], [3, 75], [4, 30], [5, 45], [6, 90], [12, 55]],
    Medium: [[1, 50], [2, 50], [3, 130], [4, 30], [5, 25], [7, 45], [8, 130], [11, 45], [12, 50]],
    Heavy: [[1, 60], [2, 60], [3, 240], [4, 30], [7, 25], [9, 45], [10, 190], [11, 50], [12, 50]],
  };
  // With one hand, the medium and the heavy blow do not wait before or after they hit.
  const ONE_HAND_BLOW = {
    Light: BLOW.Light,
    Medium: [[1, 50], [2, 50], [3, 50], [4, 30], [5, 25], [7, 45], [8, 45], [11, 45], [12, 50]],
    Heavy: [[1, 60], [2, 60], [3, 60], [4, 30], [7, 25], [9, 45], [10, 50], [11, 50], [12, 50]],
  };
  const KICK = { Kick: [[1, 60], [2, 60], [3, 60], [4, 40], [5, 150], [6, 60], [7, 60], [8, 60]] };
  const DODGE = { Dodge: [[1, 40], [2, 40], [3, 40], [4, 60], [5, 150], [6, 60], [7, 60], [8, 60]] };
  const HURT = { Hurt: [[1, 40], [2, 110], [3, 70], [4, 70]] };
  // Goes back through the first two frames.
  const PARRY = { Parry: [[1, 40], [2, 40], [3, 50], [4, 220], [2, 50], [1, 50]] };
  // Frames 1 to 8 are the casting time, and frames 9 to 16 shoot. A channelled spell repeats frames 4 to 8.
  const SHOOT = [...frames(9, 10, 55), ...frames(11, 13, 80), ...frames(14, 16, 70)];
  const MAGIC = {
    "Casting time": [...frames(1, 8, 80), ...SHOOT],
    Instant: SHOOT,
    Channelling: [...frames(1, 3, 80), ...Array.from({ length: 5 }, () => frames(4, 8, 130)).flat(), [3, 80], [2, 80]],
  };

  // ---- Weapons ----
  // needs is the hand that must hold a weapon of its list in weapons. The other hand can be empty, or
  // hold something of its own list. Animations without needs are for all weapons.
  const TWO_HANDED = { needs: "mainHand", weapons: { mainHand: ["two-handed-sword"], offHand: [] } };

  // seconds are trial lengths for even frames, and the time in which cloth moves. An Animation that
  // does not loop stops at its last frame.
  // twoHanded is the Animation that takes its place with a two-handed weapon.
  // wind says how much air moves cloth and hair: as in a walk or as in a run.
  // settle is the frame, counted from 0, from which cloth comes to rest.
  const ANIMATIONS = {
    idlePeace: { name: "Idle Peace", seconds: 2.4, frames: 8, loop: true },
    idleBattle: { name: "Idle Battle", seconds: 1.6, frames: 8, loop: true, twoHanded: "idleBattleTwoHanded" },
    idleBattleTwoHanded: { name: "Idle Battle, two hands", seconds: 1.6, frames: 8, loop: true, ...TWO_HANDED },
    walkPeace: { name: "Walk Peace", seconds: 0.95, frames: 8, loop: true, wind: "walk" },
    walkBattle: { name: "Walk Battle", seconds: 0.95, frames: 8, loop: true, wind: "walk", twoHanded: "walkBattleTwoHanded" },
    walkBattleTwoHanded: { name: "Walk Battle, two hands", seconds: 0.95, frames: 8, loop: true, wind: "walk", ...TWO_HANDED },
    run: { name: "Run", seconds: 0.64, frames: 16, loop: true, wind: "run" },
    // Also throws weapons.
    mainHandAttack: { name: "Main-Hand Attack", seconds: 0.6, frames: 12, loop: false, settle: 9, plays: ONE_HAND_BLOW, needs: "mainHand", weapons: { mainHand: ["sword"], offHand: ["sword", "shield"] } },
    offHandAttack: { name: "Off-Hand Attack", seconds: 0.6, frames: 12, loop: false, settle: 9, plays: ONE_HAND_BLOW, needs: "offHand", weapons: { mainHand: ["sword", "staff"], offHand: ["sword"] } },
    twoHandedAttack: { name: "Two-Handed Attack", seconds: 0.65, frames: 12, loop: false, settle: 9, plays: BLOW, ...TWO_HANDED },
    // The Off hand holds the bow, and the Main hand draws it.
    bowShoot: { name: "Bow Shoot", seconds: 0.7, frames: 8, loop: false, plays: { Shoot: [...frames(1, 5, 90), [6, 220], [7, 90], [8, 160]] }, needs: "offHand", weapons: { mainHand: [], offHand: ["bow"] } },
    magicShoot: { name: "Magic Shoot", seconds: 1.1, frames: 16, loop: false, plays: MAGIC, needs: "mainHand", weapons: { mainHand: ["staff"], offHand: ["sword", "shield"] } },
    kicking: { name: "Kicking", seconds: 0.5, frames: 8, loop: false, plays: KICK, twoHanded: "kickingTwoHanded" },
    kickingTwoHanded: { name: "Kicking, two hands", seconds: 0.5, frames: 8, loop: false, plays: KICK, ...TWO_HANDED },
    offHandParry: { name: "Off-Hand Parry", seconds: 0.25, frames: 4, loop: false, plays: PARRY, needs: "offHand", weapons: { mainHand: ["sword", "staff"], offHand: ["sword"] } },
    doubleHandParry: { name: "Double-Hand Parry", seconds: 0.25, frames: 4, loop: false, plays: PARRY, ...TWO_HANDED },
    shieldBlock: { name: "Shield Block", seconds: 0.2, frames: 3, loop: false, plays: { Block: [[1, 40], [2, 70], [3, 60]] }, needs: "offHand", weapons: { mainHand: ["sword", "staff"], offHand: ["shield"] } },
    dodge: { name: "Dodge", seconds: 0.5, frames: 8, loop: false, plays: DODGE, twoHanded: "dodgeTwoHanded" },
    dodgeTwoHanded: { name: "Dodge, two hands", seconds: 0.5, frames: 8, loop: false, plays: DODGE, ...TWO_HANDED },
    hurt: { name: "Hurt", seconds: 0.3, frames: 4, loop: false, plays: HURT, twoHanded: "hurtTwoHanded" },
    hurtTwoHanded: { name: "Hurt, two hands", seconds: 0.3, frames: 4, loop: false, plays: HURT, ...TWO_HANDED },
    // The character is thrown on its back, but it is alive. Both are the same for all weapons, and a
    // two-handed weapon is only in the Main hand. after is the Animation that comes before this one.
    falldown: { name: "Falldown", seconds: 0.6, frames: 8, loop: false, plays: { Falldown: [[1, 50], [2, 50], [3, 45], [4, 45], [5, 60], [6, 70], [7, 80], [8, 90]] } },
    getUp: { name: "Get Up", seconds: 0.65, frames: 8, loop: false, after: "falldown", plays: { "Get Up": [[1, 90], [2, 80], [3, 80], [4, 70], [5, 70], [6, 70], [7, 70], [8, 70]] } },
    death: { name: "Death", seconds: 1, frames: 8, loop: false, plays: { Death: frames(1, 8, 90) } },
  };

  // How many frames an Animation has.
  const framesOf = (animation) => ANIMATIONS[animation].frames;

  // held: { mainHand, offHand }, the ids of what is in the hands, or nothing.
  function canPlay(animation, held) {
    const { needs, weapons, twoHanded } = ANIMATIONS[animation];
    if (twoHanded) return !canPlay(twoHanded, held);
    return !needs || Object.keys(weapons).every((hand) => (held[hand] ? weapons[hand].includes(held[hand]) : hand !== needs));
  }

  // One way to play an Animation, as [frame counted from 1, milliseconds]. Without a name it is the first one.
  function playOf(animation, name) {
    const { plays = {}, seconds, frames: count } = ANIMATIONS[animation];
    return plays[name] ?? Object.values(plays)[0] ?? frames(1, count, (seconds * 1000) / count);
  }
  const secondsOf = (animation, play) => playOf(animation, play).reduce((sum, [, time]) => sum + time, 0) / 1000;
  // The frame at a time, counted from 0.
  function frameAt(animation, seconds, play) {
    const list = playOf(animation, play), length = secondsOf(animation, play);
    let left = Math.max(0, ANIMATIONS[animation].loop ? seconds % length : seconds) * 1000;
    return (list.find(([, time]) => (left -= time) < 0) ?? list.at(-1))[0] - 1;
  }

  // From the middle of these Animations on, the character lies on the ground.
  const isLying = (animation, frame) => ["death", "falldown"].includes(animation) && frame >= framesOf(animation) / 2;

  Object.assign(NV, { FACINGS, ANIMATIONS, framesOf, canPlay, playOf, secondsOf, frameAt, isLying });
})((globalThis.NV ??= {}));
