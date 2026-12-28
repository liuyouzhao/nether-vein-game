# Render System

Module: Rendering Layer (Raylib)

HTML: `demos/rendering/`

C++: `render-system` and `greybox/` in `src/rendering-layer/`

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

## Now and later

Only the player character and the followers use the render system now. Map tiles, props, enemies and effects are still drawn directly.

An adapter for real art does not exist yet. The Asset specification is not defined.
