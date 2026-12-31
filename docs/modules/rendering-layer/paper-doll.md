# Paper Doll

Module: Rendering Layer (Raylib)

Source: [rendering-system](../../rendering-system.md) §1, §7 and §8

HTML: `demos/paper-doll/`, test page `demos/paper-doll-viewer.html`

C++: `paper-doll`, `equipment` and `animations` in `src/rendering-layer/`, test program `paper-doll`

The Paper Doll decides which Layers of a character are visible, in which order they are drawn, and which Animation, Facing and frame they show. It never draws anything itself. The result is a figure for the [Render System](render-system.md).

## Equipment slots and Layers

| Slot | Layers, from the outside to the inside |
| --- | --- |
| Head | decoration, headgear, beard, hair |
| Face | mask |
| Neck | necklace |
| Torso | coat or plate, mail, shirt |
| Gauntlets | gauntlets |
| Waist | thing at the waist, belt |
| Legs | plate, mail, shorts, stockings |
| Feet | footwear |
| Back | cloak or robe |
| Main hand | weapon |
| Off hand | weapon or shield |

- The body is always drawn. Underwear is not equipment: it is a picture of its own over the body, and players can dye it.
- Some equipment has `body_type: "female"`. Only female characters can wear it.
- Hair is a replaceable part of the body.
- There are three shirts for everybody, and all are outside the trousers. The Long-Sleeved Shirt and the Short-Sleeved Shirt reach the top of the thigh. The Cropped Shirt has almost no sleeves and ends just below the waist.
- Only for women, on the same Layer as the shirts: Short Shirt, Battle Dress, Strapped Bodysuit, Short Dress and Slit Dress. Mail and plate can be worn over them.
- Long Socks and Sheer Stockings are on the innermost Layer of the legs, so trousers and shoes go over them. Long Socks end below the knee of a woman, and above the ankle of a man. Only women wear Sheer Stockings. They have an `opacity`, so the skin shows through.
- On a male body, the Mail Shirt is as long as the Long-Sleeved Shirt. On a female body, it ends below the chest and has short sleeves. Mail leggings are very tight.
- The Breastplate has no arms. Full Plate is the same breastplate with round shoulders and plates on the upper arms, and the forearms stay free. Both exist without a skirt and with a skirt of plates, and for women also with only the front of the skirt. Each of these is its own equipment.
- The Curved Breastplate, the Chest Plate and the Left Chest Plate cover only the chest. Leather straps hold them, and always have the same colour.
- The Open Helmet and the Full Helmet have the same shape for everybody. They are drawn after the hair, so long hair can be seen below them.
- Plate Leggings cover the thigh, the knee and the shin.
- Shorts and Trousers are on the same Layer, so only one of them can be worn.
- Every picture has a tint, except for small fittings, strings and arrows, which are `fixed` in `equipment.js`. Who can dye what is a rule of the game, and is not decided here.
- There are five cloaks: Short Cloak, Long Cloak, Pointed Cloak, Fur Cloak and Samurai Cloak. All except the Fur Cloak show the emblem of the Party. They hang behind the arms, so that they do not go through a shield. A robe never shows the emblem.
- Some equipment has more than one picture, and each one has its own colour. These are its `extra_images`. The round shoulder plates of Full Plate are one of them, because they lie on the cloak.
- A thing at the waist hangs on the belt that is worn, or on a thin belt when there is none.
- A decoration of headgear only `fits` some headgear, and is not drawn with any other.
- A weapon is held `like` another one: a Dagger like the Short Sword, for example. It has the same Animations.
- [Equipment List](equipment-list.md) describes every equipment.

## hide_lower_layers

`hide_lower_layers` belongs to the kind of equipment. Players cannot change it. It hides every inner Layer of the same slot, never another slot or the body.

- **true:** robe, mail leggings, plate leggings
- **false:** everything else

An item can be switched off. It is then drawn as if it was not worn, so it hides nothing.

Headgear and masks can hide hair, a beard or a mask. These rules are a table of data in `demos/paper-doll/hidden-parts.js`. Whoever shows a figure asks this table. A new rule is a new line there, and never code for a single item.

## Draw order

From back to front: body, legs, feet, torso, head. The torso covers the legs, so a robe needs no special rule. The other slots depend on the Facing:

| Facing | Cloak | Main hand | Off hand |
| --- | --- | --- | --- |
| South-east, south, south-west | Behind the body | Front | Front |
| West | Behind the body | Arm | Front |
| North-west | In front of the body | Behind | Front |
| North | In front of the body | Behind | Behind |
| North-east | In front of the body | Front | Behind |
| East | Behind the body | Front | Arm |

- **Front:** in front of the whole character.
- **Arm:** in front of the arm that holds the item, but behind the rest of the character, because this arm is on the far side.
- **Behind:** behind the whole character.
- A character that lies on the ground lies on its cloak in every Facing.

This table is only for adapters that draw whole Layers, such as the Greybox adapter. For sheets, the order is in `demos/paper-doll/draw-order.js`: see [Draw order of the sheets](#draw-order-of-the-sheets).

## Poses

These rules keep the number of pictures low.

- A pose never depends on what the hands hold. The weapon follows the hand.
- Both hands are always fists.
- An Animation in which both hands hold the weapon is an Animation of its own. `twoHanded` names it. Falldown, Get Up, Idle Peace, Walk Peace, Run and Death are the same for all weapons, and a two-handed weapon is only in the Main hand.
- Everybody dies on the front. In Falldown the character lies on its back and is alive: it holds its chest up with an elbow and looks at the enemy.

## Builds

- All male Builds have the same legs. So clothes for the legs and feet are made once for men.
- All female Builds are the same above the hips. So cloaks, and clothes that end above the hips, are made once for women. Clothes that cover the hips are made for every female Build.

## Sheets

`demos/tools/make-sheets.mjs` paints all parts once, and `demos/paper-doll-viewer.html` shows characters from the finished pictures. A sheet is one picture with one part of a character in one Animation: 8 rows for the Facings and one column for each frame. The sheets are not in the repository.

The viewer offers all equipment that has sheets. So new equipment needs its entry in `equipment.js`, its art, and new sheets, and the viewer does not change.

- The game uses one size, in which a standing man is 180 pixels high. There is a second size of 233 pixels, only for Idle Peace that faces south.
- A weapon only has sheets for the Animations that can be played with it.
- Everything with a tint is painted in a light colour, and the tint is multiplied.
- The sheet of Sheer Stockings is denser than they are, and the `opacity` makes it lighter when it is shown.
- A lighter trim, or a lace that is lighter than its shoe, is a lighter tone in the same picture. A part with a tint of its own is a sheet of its own.
- A sheet is only cut by the body. It does not know what else is worn. So one picture of a hairstyle or a shirt fits every other equipment. Every cloak, robe, hairstyle, headgear and held item has two pictures: one behind the body, and one in front of it.
- The work is divided into jobs that can stop and go on at any time, and two computers can share it. The head of `make-sheets.mjs` explains how.

### Draw order of the sheets

Every one of the 8 Facings has its own list of steps, from back to front. There are three sets of lists: for a standing body, for a body on its back, and for one on its front. All of this is data in `draw-order.js`.

| Step | Sheets, from back to front |
| --- | --- |
| behind | The pictures behind the body: cloak, headgear, hair and held items, in the order of the Facing |
| body | Body without the arms, underwear, head, beard, socks or stockings, trousers, leg mail, leg plate, footwear, arms |
| torso | Shirt or dress with its trim, mail, coat or plate, sleeves in front of a breastplate, plates on the arms, gauntlets |
| belt | Belt and buckle |
| waist | The thing at the waist and its fittings |
| necklace | Cord, setting, pendant |
| cloak | Cloak or robe, emblem, round shoulder plates |
| head | Mask, hair, headgear, decoration |
| mainHand, offHand | What the hand holds |

What the order cannot solve is solved with a hole in a picture. There are two kinds:

- **Holes that are painted.** They only depend on the body. A cloak has a hole where the body is closer, and a thing at the waist has one where an arm is closer. Legs and clothes never make a hole in a thing at the waist.
- **Holes that are made when a figure is shown.** They depend on two things that are worn together. What a cloak has covered does not come out again behind it: this is for things at the waist, and for small pieces of held items. The adapter reads the pixels of both pictures for them. A browser does not allow this for a page that was opened as a local file, so these holes are missing there.

In Bow Shoot the body is turned, and the order of the Facing of the body counts. Seen from the north and the north-east, a cloak or robe hides the thing at the waist, so it is not drawn.

Full Plate has no picture of its own for the breastplate. It is the Breastplate with the same skirt, and plates on the arms and on the shoulders.

## Animations

Every Animation has its own number of frames for each of the 8 Facings. The Facings are defined in [Movement / Collision](../world-system/movement-collision.md).

| Animation | Frames | Weapons |
| --- | --- | --- |
| Idle Peace, Walk Peace | 8 | All |
| Idle Battle, Walk Battle | 8 | All, with an own version for two-handed weapons |
| Run | 16 | All |
| Main-Hand Attack | 12 | One-handed weapons in the Main hand. Also throws weapons |
| Off-Hand Attack | 12 | One-handed weapons in the Off hand |
| Two-Handed Attack | 12 | Two-handed weapons |
| Bow Shoot | 8 | Bows |
| Magic Shoot | 16 | Staffs and wands |
| Kicking, Dodge | 8 | All, with an own version for two-handed weapons |
| Off-Hand Parry | 4 | One-handed weapons in the Off hand |
| Double-Hand Parry | 4 | Two-handed weapons |
| Shield Block | 3 | Shields |
| Hurt | 4 | All, with an own version for two-handed weapons |
| Falldown, Get Up | 8 | All |
| Death | 8 | All |

- Damage and movement never depend on frames.
- All Layers use the same Animation, Facing and frame.
- There can be several ways to play an Animation. Each one is a list of frames with their times, and it can leave out or repeat frames.
- The three attacks can be light, medium or heavy. A heavier blow goes deeper and uses later frames.
- Magic Shoot can have a casting time, be instant, or be channelled. Frames 1 to 8 are the casting time, and frames 9 to 16 shoot. A channelled spell repeats frames 4 to 8.
- Falldown is for a heavy blow or a kick that throws the character on its back. It stays in the last frame until Get Up. After that, the Animation changes to Idle Battle at once.

The lengths are trial values.

`demos/dusk-vault.html` still shows the Greybox figure with the first Animations. They are in `demos/rendering/greybox-animations.js`.

## Who uses it

The player character and the followers, in the world and in UI portraits. Enemies do not use it. `enemy-figure` draws them.

The equipment in `test-characters` is hard-coded and only changes how a character looks. The Paper Doll Test panel in the demo is temporary. It shows or hides each Layer.

## Not defined

- How the real equipment system chooses the art
- Final lengths of the Animations
- Enemies that look like players
