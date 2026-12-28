# UI

Module: Rendering Layer (Raylib)

Demo: `demos/dusk-vault.html`

## Skill bar

- One row shows the active skills of the whole Party.
- The skills of one unit form its Skill group. A line in the owner's colour runs below the group, and every skill shows a small portrait of its owner in the lower right corner.
- Potion and Interact are not skills. They have their own frame beside the skill bar.
- A skill shows its key, its remaining cooldown, and whether its owner has enough MP. It is greyed out when its owner is dead.
- Clicking a skill aims at the closest enemy. Using its key aims at the pointer.
- When the row is too long for the window, it scrolls.

## Party frames

Each follower has a small frame with its portrait, name, HP and MP. A long list scrolls.

## Attributes panel

The panel has one tab for each member of the Party. It shows the Profiles, attributes, both hands and skills.

## Demo only

The buttons `+ Mage`, `+ Warrior` and `- Last` change the size of the Party for testing. They are not a feature of the game.

## Not defined

- Final layout and art
- How the skill bar is arranged when followers have many skills
