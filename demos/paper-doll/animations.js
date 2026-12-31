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
  // The frames of a blow: 1 to 7 go up, 8 to 10 wind up a little further, 12 is over the head, 14 to 18 go deeper and deeper,
  // and 19 to 24 go back. A blow has four parts:
  //   - it winds up slowly, and nearly stops in frames 7 to 10. The heavier, the longer
  //   - it comes down in one or two frames. The others are left out, so that it is sudden
  //   - it stops where it hits, as if the weapon were stuck: frame 14, 15 or 16. At the end of the stop the body trembles
  //   - its weight takes it deeper, where it brakes, and then it goes back
  // Times are steps of a screen with 60 pictures a second. The third number is how far the body trembles, in pixels of a sheet.
  const steps = (...list) => list.map(([frame, count, tremble = 0]) => [frame, (count * 1000) / 60, tremble]);
  const each = (...list) => list.map((frame) => [frame, 1]);
  const ONE_HAND_BLOW = {
    Light: steps(...each(1, 3, 4, 6, 7, 9, 10, 12), [14, 2], [15, 2], ...each(20, 22, 24)),
    Medium: steps(...each(1, 2, 4, 5, 6), [7, 2], [8, 1], [9, 1], [10, 2], [11, 1], [13, 1], [15, 4, 1], [16, 3], ...each(19, 20, 21, 22, 23, 24)),
    Heavy: steps([1, 2], ...each(2, 3, 4, 5, 6), [7, 3], [8, 2], [9, 2], [10, 3], [11, 1], [13, 1], [16, 6, 1.5], [17, 2], [18, 3], ...each(19, 20, 21), [22, 2], [23, 1], [24, 2]),
  };
  const BLOW = {
    Light: steps(...each(1, 2, 4, 5, 6), [7, 2], ...each(8, 9, 10, 12), [14, 3, 1], [15, 3], ...each(20, 21, 22, 24)),
    Medium: steps([1, 2], ...each(2, 3, 4, 5, 6), [7, 3], [8, 2], [9, 2], [10, 3], [11, 1], [13, 1], [15, 5, 1.5], [16, 3], [17, 2], ...each(19, 20, 21), [22, 2], [23, 1], [24, 2]),
    Heavy: steps([1, 2], [2, 1], [3, 2], [4, 1], [5, 1], [6, 2], [7, 5], [8, 4], [9, 4], [10, 4], [11, 1], [13, 1], [16, 6, 2], [17, 3], [18, 5], [19, 2], [20, 2], [21, 2], [22, 2], [23, 1], [24, 2]),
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
    walkPeace: { name: "Walk Peace", seconds: 1.05, frames: 16, loop: true, wind: "walk" },
    walkBattle: { name: "Walk Battle", seconds: 0.95, frames: 16, loop: true, wind: "walk", twoHanded: "walkBattleTwoHanded" },
    walkBattleTwoHanded: { name: "Walk Battle, two hands", seconds: 0.95, frames: 16, loop: true, wind: "walk", ...TWO_HANDED },
    run: { name: "Run", seconds: 0.64, frames: 16, loop: true, wind: "run" },
    mainHandAttack: { name: "Main-Hand Attack", seconds: 0.6, frames: 24, loop: false, settle: 17, plays: ONE_HAND_BLOW, needs: "mainHand", weapons: { mainHand: ["sword", "staff"], offHand: ["sword", "shield", "censer"] } },
    offHandAttack: { name: "Off-Hand Attack", seconds: 0.6, frames: 24, loop: false, settle: 17, plays: ONE_HAND_BLOW, needs: "offHand", weapons: { mainHand: ["sword", "staff", "wand"], offHand: ["sword"] } },
    twoHandedAttack: { name: "Two-Handed Attack", seconds: 0.65, frames: 24, loop: false, settle: 17, plays: BLOW, ...TWO_HANDED },
    // The Off hand holds the bow, and the Main hand draws it.
    bowShoot: { name: "Bow Shoot", seconds: 0.7, frames: 8, loop: false, plays: { Shoot: [...frames(1, 5, 90), [6, 220], [7, 90], [8, 160]] }, needs: "offHand", weapons: { mainHand: [], offHand: ["bow"] } },
    magicShoot: { name: "Magic Shoot", seconds: 1.1, frames: 16, loop: false, plays: MAGIC, needs: "mainHand", weapons: { mainHand: ["staff", "wand"], offHand: ["sword", "shield", "censer"] } },
    kicking: { name: "Kicking", seconds: 0.5, frames: 8, loop: false, plays: KICK, twoHanded: "kickingTwoHanded" },
    kickingTwoHanded: { name: "Kicking, two hands", seconds: 0.5, frames: 8, loop: false, plays: KICK, ...TWO_HANDED },
    offHandParry: { name: "Off-Hand Parry", seconds: 0.25, frames: 4, loop: false, plays: PARRY, needs: "offHand", weapons: { mainHand: ["sword", "staff", "wand"], offHand: ["sword"] } },
    doubleHandParry: { name: "Double-Hand Parry", seconds: 0.25, frames: 4, loop: false, plays: PARRY, ...TWO_HANDED },
    shieldBlock: { name: "Shield Block", seconds: 0.2, frames: 3, loop: false, plays: { Block: [[1, 40], [2, 70], [3, 60]] }, needs: "offHand", weapons: { mainHand: ["sword", "staff", "wand"], offHand: ["shield"] } },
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

  // How far the body trembles to the side at a time: only in the last three steps of a stop, to and fro.
  function trembleAt(animation, seconds, play) {
    let left = seconds * 1000;
    for (const [, time, far = 0] of playOf(animation, play)) {
      if (left < time) { const step = Math.floor(((time - left) * 60) / 1000); return far && step < 3 ? (step % 2 ? far : -far) : 0; }
      left -= time;
    }
    return 0;
  }

  // From the middle of these Animations on, the character lies on the ground.
  const isLying = (animation, frame) => ["death", "falldown"].includes(animation) && frame >= framesOf(animation) / 2;

  Object.assign(NV, { FACINGS, ANIMATIONS, framesOf, canPlay, playOf, secondsOf, frameAt, trembleAt, isLying });
})((globalThis.NV ??= {}));
