# How the art is made

No picture in the game is drawn by hand, and none comes from an image generator. Scripts build simple 3D models, and code turns them into pixel art.

## The steps

1. **Sculpt.** Scripts in `tools/art3d` build each model in Blender. The camera looks down at 30 degrees and the sun comes from the top left, always.
2. **Capture.** Blender does not save a picture. It saves facts about each point: where it is, which way it faces, what it is made of, and how much sun reaches it.
3. **Paint.** `pixels.py` gives each pixel one owner and one of nine steps on that material's colour ramp. Shade also turns towards purple. Edges get darker where something stands behind, and brighter where they catch the sun.
4. **Pack.** `tools/art/export.py` packs the sheets for the game. It stops with an error if any pixel is off the palette.

## Who makes what

| Script | What it makes |
|---|---|
| `room.py`, `shop.py` | The shop, its furniture and shadows, at four times of day |
| `front.py` | The street, by day and by night, and the tuk-tuk |
| `bench.py`, `tools.py`, `toolset.py` | The workbench and everything on it |
| `folk.py`, `figure.py`, `pose.py` | People: bodies, faces and poses. Their looks are in `tools/art/cast.py` |
| `icon.py`, `tools/art/icons.py` | The app icon |
| `kit.py`, `things.py` | Shared shapes and small objects |
| `tools/art/effects.py`, `props.py`, `logo.py`, `fonts.py` | Steam, splashes, small icons, the title and the letters |

Drinks are different. The game paints them live in `src/render`, because every cup is filled by the player.

## Run it

You need Blender 5.3, and Python with NumPy and Pillow. Renders go to `notes/3d`, which Git ignores.

```sh
blender -b -P tools/art3d/front.py -- notes/3d
python tools/art/export.py front
```

`export.py` without a name packs everything.
