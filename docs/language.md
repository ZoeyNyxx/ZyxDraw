# Zyxd language reference

> Interim copy from the old README. The full reference is being written.

## Shapes

```text
canvas(width=450, height=270)

box is rect(x=20, y=20, width=155, height=99, radius=8, fill=lightblue, stroke=navy, stroke-width=2)
dot is circle(cx=234, cy=69, r=40, fill=gold)
oval is ellipse(x=302, y=38, rx=60, ry=25)
any_line is line(x1=24, y1=138, x2=174, y2=200, stroke=red, stroke-dasharray="6 4")
zig_zag is polyline(points="0,0 55,49 98,-1", fill=none, stroke=black, x=196, y=153)
tri is polygon(points="50,0 137,81 0,80", fill=orange, radius=15, x=302, y=125)
sine is path(d="M 0 0 C 60 -50 83 46 147 0", fill=#AAA, stroke=red, stroke-width=3, x=36, y=219)
footer is text("ZoeyNyxx.com", x=355, y=233, font-size=20, align=middle)
```

- `name is type(attributes)`. The name is optional; you only need it to refer to the shape.
- Attribute names and values follow SVG. Every attribute has a default.
- Long attribute lists may span several lines; commas are then optional.
- Comments start with `#`.
- `x` / `y` (or `left` / `top`) are the top-left of the shape's box. Circles and ellipses also take `cx` / `cy`.

It will produce the following drawing:

![Shapes](../images/004_shapes.png)

## Paths written as steps

A `path` draws with `d`, the same short text as in SVG: `d="M 20 20 L 180 20 L 100 160 Z"`. It can also be written as steps, one per line, in an indented block under `path(...):`. Each step says what it does:

```text
shield is path(fill=lightblue, stroke=navy, stroke-width=3):
  start(20, 20)
  line(180, 20)
  line(y=100)
  curve(100, 180, hx=180, hy=160)
  smooth(20, 100)
  close
```

This is the same path as `d="M 20 20 L 180 20 V 100 Q 180 160 100 180 T 20 100 Z"`, and the SVG gets exactly that `d`. A path has `d` or steps, never both.

| Step | What it draws | SVG |
| ---- | ------------- | --- |
| `start(x, y)` | The first point. Every path written as steps begins with it, and only the first step is `start`. | `M` |
| `jump-to(x, y)` | Begins a new part of the path at x, y, without drawing a line to it. | `M` |
| `line(x, y)` | A straight line to x, y. `line(x=...)` goes only across, `line(y=...)` only up or down. | `L`, `H`, `V` |
| `curve(x, y, x1, y1, x2, y2)` | A curve to x, y, pulled by two handles: x1, y1 near the start and x2, y2 near the end. | `C` |
| `curve(x, y, hx, hy)` | A curve to x, y, pulled by one handle, hx, hy. | `Q` |
| `smooth(x, y, x2=..., y2=...)` | A curve that goes on smoothly from the curve before: its first handle mirrors the last handle of that curve. | `S` |
| `smooth(x, y)` | The same after a one-handle curve: its handle mirrors the one before. | `T` |
| `arc(x, y, r=...)` | Part of a circle to x, y. `rx` and `ry` instead of `r` give part of an ellipse, and `turn` turns it (in degrees). `long=yes` takes the long way round, and `clockwise=no` goes the other way. | `A` |
| `close` | A straight line back to where this part began. | `Z` |

- **Values** are written in order, as in the table (`line(180, 20)`), or by name (`line(x=180, y=20)`), or both: `curve(100, 180, hx=180, hy=160)`. The values are plain numbers, as in `d`. Inside a custom shape they can be calculations with its parameters, like `line(size / 2, 0)`.
- **An arc** goes clockwise and the short way unless told otherwise: `long=no` and `clockwise=yes` are the defaults. `arc(180, 100, 80)` is the same as `arc(180, 100, r=80)`.
- **Relative steps:** add `-relative` to a step (`line-relative`, `curve-relative`, `smooth-relative`, `arc-relative`, `jump-to-relative`) and its numbers count from where the step starts instead of from the top-left: `line-relative(50, 0)` goes 50 to the right. Handles count from the start of the step too. These are SVG's lower-case commands (`l`, `c`, ...).

### `close` and open paths

`close` is written on its own, without `( )`, like `Z` in SVG. It draws a straight line back to the point where the part began (the `start`, or the last `jump-to`), and joins the two ends neatly.

The end of the indented block does **not** close the path. A path without `close` stays open: a wave, a curved arrow, or a line with several parts, like this one with two:

```text
streams is path(fill=none, stroke=steelblue, stroke-width=3):
  start(0, 20)
  curve(120, 20, hx=60, hy=0)
  jump-to(0, 60)
  curve(120, 60, hx=60, hy=40)
```

Each part can be closed on its own: a `close` before a `jump-to` closes the part before it. Two closed parts make a ring when the path has `fill-rule=evenodd`.

An open path is still filled (as in SVG): add `fill=none` to see only its line.

### Switching between `d` and steps

In the drawing area, right-click a path and choose **Write as steps** to turn its `d` into steps, or **Write as d** to turn its steps back into `d`. The drawing stays the same, and the numbers stay as they are written. Paths with calculations cannot be switched. Comments inside the block of steps are not kept when it becomes `d`.

The points of a path written as steps can be dragged in the drawing area: only the step's own numbers change. Adding and deleting points, bending a side, making a point smooth or a corner, and drawing on from an end work on paths written with `d` for now: use **Write as d** first.

## Text along a path

A text can follow a path, for a label on a curved line or around a shape:

```text
curve is path(d="M 0 80 C 60 0 140 0 200 80", fill=none, stroke=gray, x=20, y=20)
label is text("Along the curve", along=curve, start=50%, align=middle)
```

- `along=` names the path. The text sits on it and runs in the path's direction. If it comes out upside down, add `reverse=yes` to run it the other way, on the other side of the path.
- `font-size` sets its size, as for any text. On a tight curve, a smaller size keeps the letters apart.
- `start=` is where the text begins on the path, in pixels or `%` of the path's length. With `align=middle`, `start=50%` centers it.
- The path can be hidden with `display=none` when only the text should show, and it can be in another group.
- The text is one line. It takes the path's place, so it has no `x` / `y`, and it is not dragged on its own: move the path, or change `start`.
- It exports to plain SVG `<textPath>`.

## Position and size

Example code

```text
a is rect(x=10%, y=20, width=50%, height=40)     # percent of the parent (or canvas)
b is rect(right=20, bottom=20, width=100, height=50)  # from the right and bottom edges
c is rect(left=10%, right=10%, y=0, height=30)   # stretch: left + right set the width
d is rect(right-of=a 40, below=c 10)             # relative to other shapes, with a gap
```

- Relative: `right-of`, `left-of`, `above`, `below`. One per axis.
- There will be an error on any conflict. Example: two ways to place the same axis, opposite anchors, or a loop of anchors (`a` right of `b`, `b` right of `a`).
- `canvas(width=..., height=..., background=...)` sets the frame used for percent. Without it the frame is 1000 x 600.
- `canvas(infinite)` has no frame: the SVG is sized to what is drawn (plus 20 px), positions may be negative, and top-level shapes use pixels (`%` and `right` / `bottom` need a group with a size). The drawing area gives room to draw anywhere.

## Rotate and scale

```text
card is rect(x=150, y=50, width=100, height=50, rotate=30)        # degrees, clockwise
Nyxx is letter_z(color=gold, rotate=-57.5, scale=1.1)                  # custom shapes too
back is polygon(points="0,20 60,20 60,0 100,40 60,80 60,60 0,60", scale=-1 1)   # mirror
```

Around the center of the shape's box. They change only the drawing: positions, anchors and `%` use the unturned box. `scale` takes one number, or two (horizontal, vertical).

## Groups

```text
server is group(x=100, y=50):
  box is rect(width=200, height=100, fill=lightgray)
  title is text("API Server", x=10, y=10)

line(from=server.box, to=db)
```

Attributes go in `( )`, children are indented below `:`. Names only need to be unique among siblings; refer to a child as `server.box`. Children are placed from the group's top-left. A group whose children use `%` needs a `width` and `height`.

## Layers

```text
background is layer():
  sky is rect(width=100%, height=100%, fill=lightblue)
shapes is layer():
  sun is circle(x=80%, y=10%, r=20, fill=gold)
```

A layer is a group for one part of the drawing. It is written at the top level only (not inside a group, a custom shape or another layer), and without a `width` / `height` it covers the canvas, so `%` works inside it. Later layers are drawn in front. In SVG it is a plain `<g>`.

The **Layers** view in the right panel lists every top-level shape, group and layer, front-most first; layers and groups open to show their shapes. Click a row to select the shape; its layer becomes the **active layer**, and new shapes you draw or paste go into it. The eye on a row hides or shows it (`display=none`), **+** adds a new layer. Drag a row to put it in front of or behind another row, or into a layer or group; the shape stays in place on the canvas. Right-click a row to delete it. A click in the drawing selects what is in a layer, never the whole layer.

Shapes can refer to shapes in any layer, in front or behind (`right-of=back.sky`): the whole drawing is read before anything is placed. Moving a shape to another layer changes its path (`back.sky` becomes `front.sky`), so before such a move or a delete breaks a reference, ZyxDraw lists what would break and lets you go ahead or cancel.

## Styles

```text
card is style(fill=white, stroke=gray, stroke-width=2, radius=8)
a is rect(width=100, height=60, style=card)
b is rect(width=100, height=60, style=card bold, fill=yellow)   # own attributes win
```

Several styles apply left to right. Styles cannot set positions.

## Shadow

```text
card is rect(x=20, y=20, width=160, height=90, radius=8, fill=white, shadow=yes)
note is rect(right-of=card 30, y=20, width=120, height=60, fill=lightyellow, shadow=8)
```

`shadow=yes` gives any shape, group or custom shape a soft shadow, a little down and to the right. A number is its size in pixels (`yes` is 4). It is black and partly see-through, written as a plain SVG `filter`. See [Common attributes](shapes/Common.md#shadow).

## Hiding shapes

```text
back is rect(width=300, height=200, fill=lightgray, display=none)
front is rect(x=20, y=20, width=100, height=60, fill=orange)
```

`display=none` hides a shape, a group or a custom shape, as in SVG. It still has its place, so anchors (`right-of=back`) and lines to it keep working. It is saved in the file and exported as `display="none"`. The eye next to each shape in the text editor adds or removes it. Hidden shapes cannot be selected in the drawing.

## Clipping

```text
top-half is clip():
  rect(width=100%, height=50%)

c is circle(cx=50, cy=50, r=50, fill=red, clip-path=top-half)
```

Only the parts inside the clip's shapes stay visible. Shapes in a clip are placed in the clipped shape's box (`%` of that shape), so one clip fits any size. Works on groups too.

## Gradients

```text
canvas(width=400, height=240, background=sky)
sky is gradient(from=#7a2a5a, to=#f6c3a8, angle=90)
sun is gradient(type=radial, from=#fff6c8, to=#ff9a5a)
glow is gradient(type=radial):
  stop(offset=0%, color=#ffd36e, opacity=0.9)
  stop(offset=100%, color=#ffd36e, opacity=0)

halo is circle(cx=300, cy=80, r=70, fill=glow)
ball is circle(cx=300, cy=80, r=35, fill=sun)
```

A gradient is used by name wherever a color goes: `fill`, `stroke`, `background`, styles and custom shape parameters. `angle` turns a linear gradient (0 = left to right, 90 = top to bottom); `type=radial` blends from the center outwards. More colors go in indented `stop(...)` lines, and a color fading to `opacity=0` gives a soft glow. It stretches over each shape's box, and is written as a plain SVG `linearGradient` / `radialGradient`.

## Patterns

```text
hatch is pattern(color=gray)
paper is pattern(type=grid, color=#9db7e0, gap=10, background=#f4f8fe)
dots is pattern(type=dots, color=steelblue, size=2)

wall is rect(x=20, y=20, width=120, height=80, fill=hatch, stroke=gray)
sheet is rect(right-of=wall 20, y=20, width=160, height=120, fill=paper)
```

A pattern repeats lines or dots over a shape, and is used by name wherever a color goes, like a gradient. `type` is `lines` (the default, hatching), `cross`, `grid` or `dots`. `gap` is the distance between lines or dots (default 8), `size` the line width or dot radius, `angle` turns it (default 45 for `lines` and `cross`), and `background` fills the space between. Unlike a gradient it keeps its size on every shape. It is written as a plain SVG `pattern`. See [Pattern](shapes/Pattern.md).

## Custom shapes and libraries

```text
database is shape(label, width=120, height=80, color=steelblue):
  body is rect(width=100%, height=100%, fill=color, radius=10)
  name is text(label, x=10, y=30)

users is database(label="Users", x=20, y=20)
orders is database(label="Orders", right-of=users 40, y=20, color=orange)
```

- A parameter without a default is required.
- Numbers can be calculations using the parameters: `rx=width / 2`, `y=(height - 20) / 2`. Put spaces around `-` (names may contain `-`).
- In `points` and `d`, put a calculation in `( )`: `points="0,(height) (aim),(height + length) 20,(height)"`. The exported SVG gets plain numbers.
- Instances take their parameters plus position and style attributes.
- Inner parts of a shape from the same file can be referenced (`users.body`). Imported shapes are sealed.
- Each use is its own line. Changing the definition changes every use. An attribute or parameter on a use's line changes only that use (`color=orange` above).
- In ZyxDraw's drawing area, an edit changes only the line of the use you edited, even when you click a part inside it. Moves, colors and parameters are written there. The definition and the other uses stay as they are. The points of a path inside a custom shape cannot be dragged: change them in the definition.

To use shapes in many drawings, put them in a **library**: a `.zyxdl` file. A library holds custom shapes, styles, gradients, patterns and clips, and draws nothing. A drawing (`.zyxd`) cannot be imported.

```text
# shapes/system.zyxdl
label is style(font-size=14)

service is shape(label, width=140, height=60):
  body is rect(width=100%, height=100%, radius=8)
  name is text(label, x=50%, y=20, align=middle, style=label)

export service

# Shown only when this library is open in ZyxDraw
preview():
  service(label="Checkout")
```

```text
# A drawing
import service from shapes.system
import * from shapes.system
import service as box from shapes.system
```

- The **library name** is the file's path with dots between folders: `shapes.system` is `shapes/system.zyxdl`. No `/`, no extension. Folder and file names of libraries use letters, digits, `-` and `_` (no dots), and upper and lower case count.
- An import looks next to the drawing first, then in the **library folder**: in ZyxDraw it is set in the settings (`ZyxDrawLibrary` by default); with the `zyxd` command it is `--library <folder>`.
- When a library is not found, the problem lists where it looked and links to **How to get libraries**. A library downloaded by hand often lands without its folders: when `speech.zyxdl` sits at the top of one of those folders and its frontmatter says `name: shapes.speech`, the problem says to move it to `shapes/`.
- `export a, b` lists what other files can import. Without it, everything is exported. A library can export what it imported.
- `import *` brings in everything exported. `as` gives an imported name another name in this file.
- Later imports override earlier ones, and a local definition always wins. Circular imports and definitions are reported.
- Create a library with **New ZyxDraw library** in a folder's right-click menu, or the command **ZyxDraw: New library**.
- `preview():` lists example uses of the library's shapes, written as in a drawing but without `x` and `y`. It is only shown when the library is open: drawings that import the library never draw it.
- **Open a library** to see all its custom shapes in a grid, each with its name ("not exported" for shapes left out of `export`). A shape without a line in `preview()` uses its defaults, and a parameter without a default shows its own name.
  - Click a shape, or put the text cursor on its line, to try other values in the **Attributes**: they are written to `preview()`, never to the shape itself. The first value for a shape adds its line (and the `preview():` block when there is none).
  - The eye next to a `name is shape(...):` line hides that shape in the drawing area only. The eye next to a line in `preview()` writes `display=none` there.
  - Shapes cannot be moved or added in a library's drawing area, and there are no Layers.

### Doc comments

`##` lines directly above a custom shape's definition are its **doc comment**: what the shape is for, and how to use it. Library authors write them so people, and editors, know what each shape does.

```text
## A rounded bubble with a pointed tail.
## @hint Set tip-x and tip-y to aim the tail.
## @section Bubbles
## @name Speech bubble
## @tags comic, talk
## @param tip-x Where the tip is, from the middle of the bubble (negative is left).
## @param label The words in the bubble.
say is shape(label, width=160, tip-x=-50, tip-y=60):
  body is rect(width=100%, height=60, radius=16)
  words is text(label, x=50%, y=20, align=middle)
```

- The lines must be right above the definition: a blank line or a plain `#` comment in between ends them. Plain `#` comments stay ordinary comments.
- Lines without a tag, before the first tag, are the description. An empty `##` line starts a new paragraph. A line without a tag after a tag continues that tag's text.
- Tags:

| Tag | What it is for |
| --- | -------------- |
| `@hint` | Shown at the bottom of the drawing area while a use of the shape is selected |
| `@section` | The group the shape belongs to in a list of shapes |
| `@name` | The name to show people (`Speech bubble` instead of `say`) |
| `@tags` | Words to find the shape by, separated by commas |
| `@param <name> <text>` | A help line for one parameter, shown when you point at it in the **Attributes** |

- All optional. Without them: no hint, the shape's own name, no section.
- A doc comment is still a comment: it never changes a drawing or its SVG, and an older Zyxd reads the file as before.
- A misspelled tag (`@hnit`) gets a "did you mean" warning, and so does `@param` with a name the shape doesn't have (`ZYX018`). Other `@` words are left alone. In a library, these warnings show when the library is open, not in the drawings that use it.

### Ready-made libraries

[Zyxd Library](https://github.com/ZoeyNyxx/zyxd-library) has libraries you can use, such as `shapes.speech`: speech bubbles `say`, `think` and `whisper`, whose tail points at any spot (`tip-x` and `tip-y`, measured from the middle of the bubble), plus `shout` and `caption`; `text-size` sets the size of the words. [examples/17_speech_bubbles.zyxd](../examples/17_speech_bubbles.zyxd) is a short comic made with them. Download a `.zyxdl` file from there into your library folder, keeping its folders (`shapes/speech.zyxdl`), then import its shapes:

```text
import say, think from shapes.speech

hello is say(label="Hello!", x=20, y=20, tip-x=-60, tip-y=70)
idea is think(label="What if...", x=220, y=20)
```

Its [README](https://github.com/ZoeyNyxx/zyxd-library#readme) lists every library and says how to get one step by step. To share a library there, see its [CONTRIBUTING.md](https://github.com/ZoeyNyxx/zyxd-library/blob/main/CONTRIBUTING.md). ZyxDraw never downloads libraries by itself.

## Frontmatter

A drawing or a library may start with **frontmatter**, as in Markdown: what the file is, who made it and which Zyxd it needs. It is optional, and it never changes what is drawn.

```text
---
name: shapes.speech
version: 1.2.0
zyxd: 0.6
description: Speech bubbles for comics and user journeys.
author: Your Name
license: MIT
tags: [comic, bubble]
---
export say, think
```

- It must be at the very top: the first line is exactly `---`, and the block ends at the next line that is exactly `---`. Without the closing line, the problem `ZYX016` (an error) says so; the Zyxd after the block still works.
- Write `key: value`, one per line. Text may be in `"..."` or `'...'`. Lists are `[a, b]`, or `- item` lines under the key. `#` starts a comment. Nothing nested.
- Known keys:

| Key | What it says |
| --- | ------------ |
| `name` | The library name, such as `shapes.speech` |
| `version` | The file's own version, `major.minor.patch` |
| `zyxd` | The oldest Zyxd version the file needs, such as `0.6`. An older Zyxd warns: "Needs Zyxd 0.6, this is 0.5" (`ZYX017`). From Zyxd 1.0, every later minor and patch version keeps reading a file written for an earlier one of the same major |
| `description` | One sentence on what the file is. In a drawing, it becomes the exported SVG's `<desc>` |
| `title` | Drawings: the exported SVG's `<title>`, read by screen readers |
| `author` | Who made it |
| `license` | Its license, such as `MIT` |
| `tags` | A list of words |

- Other keys are allowed and ignored. A near miss of a known key (`verison`, `licence`) gets a "did you mean" warning. A value a known key can't use (a `version` like `1.2`, a list for `name`) is a warning too (`ZYX016`).
- Line numbers in problems count the frontmatter's lines, so they match the file.
- Edits in the drawing area never change the frontmatter. The SVG in ZyxDraw's drawing area has no `<title>`, so it shows no tooltip; exported SVG and drawings in notes have it.
- `zyxd inspect` and `compile(...).frontmatter` give its values.

## Problems

A mistake in the text is a problem with a code, such as `ZYX104` for an unknown attribute. ZyxDraw underlines it and lists it under the drawing; the `zyxd check` command prints it. Everything that can still be drawn is drawn.

When a name is misspelled, the problem says which known name is closest:

| You wrote | The problem |
| --------- | ----------- |
| `line(from=apii, to=db)` | Unknown shape `apii`. Did you mean `api`? |
| `box is rectt(...)` | Unknown shape type `rectt`. Did you mean `rect`? |
| `rect(stroek=red)` | Unknown attribute `stroek` for `rect`. Did you mean `stroke`? |
| `style=primray` | Unknown style `primray`. Did you mean `primary`? |
| `arrow=ends` | `arrow` must be one of: none, start, end, both. Did you mean `end`? |
| `fill=hatchh` (a pattern is called `hatch`) | `hatchh` is not a color, gradient or pattern. Did you mean `hatch`? (a warning: the shape is still drawn) |

It works the same for clips, gradients, patterns, imported names and the parameters of custom shapes. A name is only suggested when one is clearly closest; with two equally close, or none close, the problem says what was not found and nothing more. A name a library has but does not export is never suggested: export it, or use one the library exports.

### Layout hints

Some drawings are correct text but almost surely not what was meant. ZyxDraw marks these as **hints**: shown faintly, never errors, and the drawing draws as written. `zyxd check` counts them but still exits with 0.

| Code | When |
| ---- | ---- |
| `ZYX301` | A text sits on a shape but reaches out of it: a label too long for its box. For a custom shape, the hint is on its use: make it wider or the text shorter |
| `ZYX302` | A shape is entirely outside a fixed-size canvas, so it does not show. A shape partly outside (a background that bleeds off the edge) gets no hint, and neither does an infinite canvas |
| `ZYX303` | A connector (a line with `from` / `to`) runs through a shape it does not join |

Overlapping shapes are usually on purpose (text on a box, shapes in a group, a line over a background), so they get no hint. Hidden shapes, rotated or scaled ones (for `ZYX301`), and a library's preview get none either. Outside a browser, text width is estimated, so a text that just fits can get a hint in `zyxd check` and none in ZyxDraw.
