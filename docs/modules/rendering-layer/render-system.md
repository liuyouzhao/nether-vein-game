# Render System

Module: Rendering Layer (Raylib)

HTML: `demos/rendering/`

C++: `render-system`, `greybox/` and `paper-doll/sheet-adapter` in `src/rendering-layer/`

The render system separates what is drawn from how it looks. Art can be replaced without changes to the game or to the [Paper Doll](paper-doll.md).

```text
Game state -> Paper Doll -> Render system -> Render adapter
```

## Render system

- It collects the items of one picture, sorts them by depth and gives them to the Render adapter. Farther items are drawn first.
- It knows nothing about equipment and nothing about how an item looks.

## Render adapter

A Render adapter turns the items into a picture.

| Method | Purpose |
| --- | --- |
| begin | Starts a picture. The view has a position and a zoom |
| drawFigure | Draws one character |
| end | Finishes the picture |

A figure has a ground point between the feet, a scale, a Facing, an Animation, a frame, a body type, the hand that attacks, and Layers from back to front. Each Layer has the name of its art and a tint. A held item also has its hand and its place.

If the place of a held item is Arm, the adapter must draw the arm that holds it before the item, and the rest of the character after it.

## Greybox adapter

It draws placeholder art with code.

- `poses`: the joints of the body in every frame
- `greybox-figure`: the skeleton, the shapes and the order of the parts
- `art`: how each art looks

### Finished pictures (C++)

Drawing all Layers of every character in every frame is slow. The adapter draws the Layers of a figure once into a texture and then only draws this texture.

- Figures share a texture if their Layers, tints, Animation, frame, Facing, attack hand, body type and size on the screen are the same. A change of equipment therefore needs no extra step.
- UI portraits use it too.
- The textures use 128 MB of video memory at most. When this limit is reached, the texture that was not used for the longest time is removed.
- Very large figures, such as a big preview, are drawn from their Layers every time.

The Paper Doll and the render system do not know about these textures.

## Sheet adapter

It draws figures from the finished [sheets](paper-doll.md#sheets). HTML: `sheet-adapter`.

- It takes the picture of every sheet of a figure, gives it its tint, and puts all of them on each other in their draw order.
- It draws a soft shadow on the ground. The shadow follows a body that falls.

In C++:

- The pictures of one figure are put together once and kept as one texture. A change of equipment needs no extra step. The textures use 256 MB at most, and the loaded sheets 768 MB.
- Sheets are loaded in the background. A figure is not shown until all its sheets are loaded. `prepare` loads them before they are needed.
- The render system is the same code for both kinds of figures. An adapter says which kind it draws.

## Now and later

Only the player character and the followers use the render system now. Map tiles, props, enemies and effects are still drawn directly.

The game still uses the Greybox adapter. Only the two Paper Doll viewers use the Sheet adapter. The Asset specification is not defined.
