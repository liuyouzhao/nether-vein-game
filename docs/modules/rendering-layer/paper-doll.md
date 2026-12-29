# Paper Doll

Module: Rendering Layer (Raylib)

Source: [rendering-system](../../rendering-system.md) §1, §7 and §8

HTML: `demos/paper-doll/`, test page `demos/paper-doll-renderer.html`

C++: `paper-doll`, `equipment` and `animations` in `src/rendering-layer/`, test program `paper-doll`

The Paper Doll decides which Layers of a character are visible, in which order they are drawn, and which Animation, Facing and frame they show. It never draws anything itself. The result is a figure for the [Render System](render-system.md).

## Equipment slots and Layers

| Slot | Layers, from the outside to the inside |
| --- | --- |
| Head | headgear, hair |
| Torso | robe, plate, mail, shirt |
| Legs | plate, mail, shorts |
| Feet | footwear |
| Back | cloak |
| Main hand | weapon |
| Off hand | weapon or shield |

- The body wears underwear and is always drawn.
- Hair is a replaceable part of the body.
- There are three shirts, and all are outside the trousers. The Long-Sleeved Shirt and the Short-Sleeved Shirt reach the top of the thigh. The Cropped Shirt has almost no sleeves and ends just below the waist.
- A mail shirt covers all shirts. Mail leggings are very tight.
- On a male body, mail is as long as the Long-Sleeved Shirt, and plate covers half of the thigh. On a female body, both end where the underwear ends.
- There are two kinds of plate for the torso. The Breastplate has no arms. Full Plate is the same breastplate with round shoulders and plates on the upper arms, and the forearms stay free. Both have a skirt of plates. Plate Leggings cover the thigh, the knee and the shin.
- Shorts and Trousers are on the same Layer, so only one of them can be worn.
- Players can only dye cloth: linen cloaks, shirts, trousers, shoes and boots. The colours of all other equipment belong to its definition.
- There are three cloaks: Short Cloak, Long Cloak and Fur Cloak. Only the two linen ones show the emblem of the Party. They hang behind the arms, so that they do not go through a shield.
- Some equipment has more than one picture, and each one has its own colour. These are its `extra_images`. The round shoulder plates of Full Plate are one of them, because they lie on the cloak.
- Samurai Armour and Samurai Leggings are only a trial in the test page. Work on them has stopped.

## hide_lower_layers

`hide_lower_layers` belongs to the kind of equipment. Players cannot change it. It hides every inner Layer of the same slot, never another slot or the body.

- **true:** robe, mail shirt, mail leggings, plate leggings, full helmet
- **false:** everything else, including the wizard hat, so the hair stays visible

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
- A dead character lies on its cloak in every Facing.

The Real adapter does not need the Facing. It paints every part alone, and a part never knows what else is worn. So one picture of a hairstyle or a shirt fits every other equipment. Every cloak, hairstyle and held item is divided into what is behind the body and what is in front of it. From back to front:

1. Behind the body: held items, hair, cloak. What of the held items is in front of the cloak is drawn over it.
2. Body, with the beard
3. Legs, feet, torso, each from the inside to the outside
4. In front of the body: cloak, round shoulder plates, hair, held items

So long hair always lies on the cloak. Sleeves that are in front of a breastplate are drawn again after it.

## Poses

These rules are for the Real adapter. They keep the number of pictures low.

- A pose never depends on what the hands hold. The weapon follows the hand.
- Both hands are always fists, and both arms are a little bent. Swords, staffs and bows point up to the front.
- The arms swing only half as much as in the first version, in a walk and in a run.
- During a blow with one hand, the other hand guards the front of the body.
- Everybody dies on the front.

## Builds

- All male Builds have the same legs. So clothes for the legs and feet are made once for men.
- All female Builds are the same above the legs. So clothes for the torso, and cloaks, are made once for women. They fit the largest legs.

## Sheets

`demos/tools/make-sheets.mjs` paints all parts once, and `demos/paper-doll-viewer.html` shows characters from the finished pictures. A sheet is one picture with one part in one pose: 8 rows for the Facings and 16 columns for the frames. The sheets are not in the repository.

- There are three sizes, for a standing man of 130, 180 or 233 pixels.
- There are 11 poses, because a blow with the Off hand has its own.
- Everything with a tint is painted in a light colour, and the tint is multiplied. So the cold light at the edges of dark cloaks is weaker than in the Real adapter.
- A sheet is only cut by the body. It does not know what else is worn, so the order of drawing is always the same.

From back to front:

1. Behind the body: held items, hair, cloak, and held items that are in front of the cloak
2. Body without the arms, underwear, head, beard
3. Legs, and then the arms
4. Shirt or mail, breastplate, sleeves that are in front of the breastplate, plates on the arms
5. Held items that are below a cloak, then the cloak with its emblem, and the round shoulder plates
6. Hair, held items

Full Plate has no picture of its own for the breastplate. It is the Breastplate with plates on the arms and on the shoulders.

## Animations

Idle, walk, run, melee, shoot, cast, hit and death. Each has 16 frames for each of the 8 Facings. The Facings are defined in [Movement / Collision](../world-system/movement-collision.md).

- Damage and movement never depend on frames.
- All Layers use the same Animation, Facing and frame.
- In the demo, attacks and casts last as long as the character stands still. Walking and running follow the distance moved.
- Only a character that stands still shows that it was hit.

The lengths are trial values.

## Who uses it

The player character and the followers, in the world and in UI portraits. Enemies do not use it. `enemy-figure` draws them.

The equipment in `test-characters` is hard-coded and only changes how a character looks. The Paper Doll Test panel in the demo is temporary. It shows or hides each Layer.

## Not defined

- How the real equipment system chooses the art
- Final lengths of the Animations
- Enemies that look like players
