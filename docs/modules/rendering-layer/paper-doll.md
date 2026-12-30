# Paper Doll

Module: Rendering Layer (Raylib)

Source: [rendering-system](../../rendering-system.md) §1, §7 and §8

HTML: `demos/paper-doll/`, test page `demos/paper-doll-viewer.html`

C++: `paper-doll`, `equipment` and `animations` in `src/rendering-layer/`, test program `paper-doll`

The Paper Doll decides which Layers of a character are visible, in which order they are drawn, and which Animation, Facing and frame they show. It never draws anything itself. The result is a figure for the [Render System](render-system.md).

## Equipment slots and Layers

| Slot | Layers, from the outside to the inside |
| --- | --- |
| Head | headgear, hair |
| Torso | robe, plate, mail, shirt |
| Legs | plate, mail, shorts, stockings |
| Feet | footwear |
| Back | cloak |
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
- Players can only dye cloth: underwear, linen cloaks, shirts, dresses, socks, stockings, trousers, shoes and boots. The colours of all other equipment belong to its definition.
- There are three cloaks: Short Cloak, Long Cloak and Fur Cloak. Only the two linen ones show the emblem of the Party. They hang behind the arms, so that they do not go through a shield.
- Some equipment has more than one picture, and each one has its own colour. These are its `extra_images`. The round shoulder plates of Full Plate are one of them, because they lie on the cloak.
- Samurai Armour and Samurai Leggings were only a trial, and have no sheets. Work on them has stopped.

## hide_lower_layers

`hide_lower_layers` belongs to the kind of equipment. Players cannot change it. It hides every inner Layer of the same slot, never another slot or the body.

- **true:** robe, mail leggings, plate leggings
- **false:** everything else, including all headgear, so the hair stays visible

An item can be switched off. It is then drawn as if it was not worn, so it hides nothing.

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

This table is only for adapters that draw whole Layers, such as the Greybox adapter. With sheets, the order does not depend on the Facing: see [Sheets](#sheets).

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

- There are three sizes, for a standing man of 130, 180 or 233 pixels.
- A weapon only has sheets for the Animations that can be played with it.
- Everything with a tint is painted in a light colour, and the tint is multiplied.
- The sheet of Sheer Stockings is denser than they are, and the `opacity` makes it lighter when it is shown.
- A sheet is only cut by the body. It does not know what else is worn, so the order of drawing is always the same. So one picture of a hairstyle or a shirt fits every other equipment. Every cloak, hairstyle and held item is divided into what is behind the body and what is in front of it.

From back to front:

1. Behind the body: held items, headgear, hair, cloak, and held items that are in front of the cloak
2. Body without the arms, underwear, head, beard
3. Socks or stockings, other legs, and then the arms
4. Shirt or dress, mail, breastplate or chest plate with its straps, sleeves that are in front of the breastplate, plates on the arms
5. Held items that are below a cloak, then the cloak with its emblem, and the round shoulder plates
6. Hair, headgear, held items

Full Plate has no picture of its own for the breastplate. It is the Breastplate with the same skirt, and plates on the arms and on the shoulders.

## Animations

Every Animation has its own number of frames for each of the 8 Facings. The Facings are defined in [Movement / Collision](../world-system/movement-collision.md).

| Animation | Frames | Weapons |
| --- | --- | --- |
| Idle Peace, Walk Peace | 8 | All |
| Idle Battle, Walk Battle | 8 | All, with an own version for two-handed weapons |
| Run | 16 | All |
| Main-Hand Attack | 12 | Short Sword in the Main hand. Also throws weapons |
| Off-Hand Attack | 12 | Short Sword in the Off hand |
| Two-Handed Attack | 12 | Two-Handed Sword |
| Bow Shoot | 8 | Bow |
| Magic Shoot | 16 | Staff |
| Kicking, Dodge | 8 | All, with an own version for two-handed weapons |
| Off-Hand Parry | 4 | Short Sword in the Off hand |
| Double-Hand Parry | 4 | Two-Handed Sword |
| Shield Block | 3 | Shield |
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
