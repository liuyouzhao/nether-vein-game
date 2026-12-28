# Lighting

Module: Rendering Layer (Raylib)

Source: [rendering-system](../../rendering-system.md) §1, §6 and §8

Dynamic lighting and shadows are a formal requirement for a later presentation system. The prototype imitates them with radial gradients around torches and characters, a vignette and attack flashes. It does not cast real shadows.

## Suggested approach

Use a lighting RenderTexture or mask:

1. Collect light sources and occluders near the screen.
2. Compute the lit area within each light's radius. If walls should cast shadows, use visibility polygons or ray intersection.
3. Combine ambient light, local lights and shadows in an off-screen lighting texture.
4. Blend it with the scene texture using a suitable blend mode.

Raylib can provide drawing, textures, off-screen buffers and shaders. It does not provide the dungeon's occlusion and depth sorting as a ready-made feature.

## Rules

- Lighting does not replace the [Line of Sight](../world-system/line-of-sight.md) game check.
- Moving lights must not affect combat rules.

## Not defined

- Light types and values
- Shadow style
- Performance budget
