# Path

Draws any shape from a list of drawing commands: straight lines, curves and arcs. It is the same `d` string as SVG, so any SVG path can be pasted in. The same path can also be written as [steps](#steps-instead-of-d), one per line.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
p is path(d="M 20 20 L 180 20 L 100 160 Z")
```

Equivalent SVG

```svg
<path d="M 20 20 L 180 20 L 100 160 Z" />
```

## Commands (in `d`)

Uppercase = absolute position. Lowercase = relative to the current point.

| Command | Meaning                         | Values                     |
| ------- | ------------------------------- | -------------------------- |
| M / m   | Move to (no drawing)            | x y                        |
| L / l   | Line to                         | x y                        |
| H / h   | Horizontal line to              | x                          |
| V / v   | Vertical line to                | y                          |
| Q / q   | Quadratic curve                 | cx cy x y                  |
| C / c   | Cubic curve                     | c1x c1y c2x c2y x y        |
| A / a   | Arc                             | rx ry rotation large sweep x y |
| Z / z   | Close the shape                 |                            |

## Attributes

| ZyxDraw | SVG | Alias | Description            | Example value |
| ------- | --- | ----- | ---------------------- | ------------- |
| d       | d   |       | Drawing commands       | "M 0 0 L 10 10" |

Also supports all [common attributes](Common.md). Without `fill=none`, an open path is filled (as in SVG).

## Examples

### 1. Triangle

```python
p is path(d="M 20 20 L 180 20 L 100 160 Z", fill=lightblue, stroke=navy, stroke-width=3)
```

```svg
<path d="M 20 20 L 180 20 L 100 160 Z" fill="lightblue" stroke="navy" stroke-width="3" />
```

### 2. Open line

```python
p is path(d="M 20 100 L 100 40 L 180 100", fill=none, stroke=black, stroke-width=3)
```

```svg
<path d="M 20 100 L 100 40 L 180 100" fill="none" stroke="black" stroke-width="3" />
```

### 3. Horizontal and vertical lines

```python
p is path(d="M 20 20 H 120 V 100 H 20 Z", fill=none, stroke=black, stroke-width=2)
```

```svg
<path d="M 20 20 H 120 V 100 H 20 Z" fill="none" stroke="black" stroke-width="2" />
```

### 4. Relative commands

```python
p is path(d="M 20 20 l 100 0 l 0 80 l -100 0 z", fill=none, stroke=black, stroke-width=2)
```

Same shape as example 3.

```svg
<path d="M 20 20 l 100 0 l 0 80 l -100 0 z" fill="none" stroke="black" stroke-width="2" />
```

### 5. Quadratic curve

```python
p is path(d="M 20 150 Q 100 10 180 150", fill=none, stroke=red, stroke-width=3)
```

```svg
<path d="M 20 150 Q 100 10 180 150" fill="none" stroke="red" stroke-width="3" />
```

### 6. Cubic curve

```python
p is path(d="M 20 100 C 60 10 140 190 180 100", fill=none, stroke=blue, stroke-width=3)
```

```svg
<path d="M 20 100 C 60 10 140 190 180 100" fill="none" stroke="blue" stroke-width="3" />
```

### 7. Arc (half circle)

```python
p is path(d="M 20 100 A 80 80 0 0 1 180 100", fill=none, stroke=green, stroke-width=3)
```

```svg
<path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="green" stroke-width="3" />
```

### 8. Heart

```python
heart is path(d="M 100 60 C 100 20 40 20 40 70 C 40 110 100 140 100 170 C 100 140 160 110 160 70 C 160 20 100 20 100 60 Z", fill=crimson)
```

```svg
<path d="M 100 60 C 100 20 40 20 40 70 C 40 110 100 140 100 170 C 100 140 160 110 160 70 C 160 20 100 20 100 60 Z" fill="crimson" />
```

### 9. Move the whole shape

```python
p is path(x=200, y=20, d="M 0 0 L 100 0 L 50 80 Z", fill=orange)
```

```svg
<path d="M 200 20 L 300 20 L 250 100 Z" fill="orange" />
```

OPEN: should `x` / `y` offset the whole path (as above), or is `d` always in frame coordinates? A simple way is to emit `transform="translate(200,20)"` in SVG.

## Steps instead of `d`

A path can be written as steps in an indented block, instead of `d` (issue #41). They compile to the same `d`. A path has one or the other, never both. The full list of steps, `close` and the `-relative` steps are in the [language reference](https://github.com/kapilsharma/ZyxDraw/blob/main/docs/language.md#paths-written-as-steps).

| Step | SVG | Values (in order, or by name) |
| ---- | --- | ----------------------------- |
| `start` / `jump-to` | M | x y |
| `line` | L, H, V | x y (only `x=`: H, only `y=`: V) |
| `curve` | C / Q | x y x1 y1 x2 y2 / x y hx hy |
| `smooth` | S / T | x y x2 y2 / x y |
| `arc` | A | x y rx ry turn, or `r=`; `long=no`, `clockwise=yes` |
| `close` | Z | none, and no `( )` |

### 10. The triangle as steps

```python
p is path(fill=lightblue, stroke=navy, stroke-width=3):
  start(20, 20)
  line(180, 20)
  line(100, 160)
  close
```

```svg
<path d="M 20 20 L 180 20 L 100 160 Z" fill="lightblue" stroke="navy" stroke-width="3" />
```

### 11. Curves, an arc and a relative step

```python
p is path(fill=none, stroke=black, stroke-width=2):
  start(20, 100)
  curve(100, 40, hx=60, hy=20)
  smooth(180, 100)
  arc(180, 160, r=30, clockwise=no)
  line-relative(-160, 0)
```

```svg
<path d="M 20 100 Q 60 20 100 40 T 180 100 A 30 30 0 0 0 180 160 l -160 0" fill="none" stroke="black" stroke-width="2" />
```

## Writing a path by hand

Think in points, not in commands. No trial and error is needed.

1. **Straight lines first.** Sketch the shape on a grid, number the corners, write `M` for the first and `L` for each next one, then `Z`. Get this right before any curve.
2. **Round a corner.** Stop the line a little before the corner, then `Q corner point-just-after-the-corner`. The curve bends toward the control point but never touches it. Or use a [polygon](Polygon.md) with `radius`, which does exactly this for every corner.
3. **A soft bend** is one `Q` with the control point where the bend is. An S-bend is two `Q`, or one `C`.
4. **Symmetry halves the work.** For a shape that looks the same upside down, the second half is the first half's points flipped through the center: `(x, y)` becomes `(2·cx − x, 2·cy − y)`.
5. **Start at 0,0** if the path will be turned or reused, and place it with `x` / `y` (or as a [custom shape](../../CustomLanguage.md)).

Letters, logos and other free-form shapes are easiest to draw with the pen tool in the drawing area (below), or in another vector editor with the `d` value copied here.

### Turning and scaling

Use `rotate` and `scale` ([common attributes](Common.md#rotate-and-scale)) instead of calculating new points. For reference, turning a point `(x, y)` anticlockwise by `θ` around `(cx, cy)` and scaling by `s` (screen coordinates, `y` down):

```
dx = x − cx,  dy = y − cy
x' = cx + s · ( dx·cos θ + dy·sin θ)
y' = cy + s · (−dx·sin θ + dy·cos θ)
```

### Drawing with the pen tool

In the drawing area, the pen button (or `B`) draws a path:

- **Click** to place a corner point.
- **Press and drag** to place a smooth point: dragging pulls out its two curve handles.
- **`Shift` + click** to join the next point with a half circle (an `A` arc); **`Shift` + press and drag** bends the arc through the mouse.
- **Click the first point** to close the shape.
- **`Enter` or double-click** leaves the path open.

The result is ordinary path text with absolute commands only, for example `path1 is path(d="M 40,80 C 40,40 120,40 120,80 L 80,120 Z")`. An open path also gets `fill=none, stroke=black`, so it shows as a line.

A curve that leaves a smooth point is written with `S`: its first handle mirrors the handle before the point, so only 4 numbers are written instead of 6. A wave drawn with a smooth point in the middle:

```zyxd
path1 is path(d="M 0,0 C 20,-20 40,-20 60,0 S 100,20 120,0", fill=none, stroke=black)
```

### Drawing with the curve tool

The curve button (or `C`) draws a smooth path without handles: click points, and the curve goes through every one. At each point it runs along the line between the points either side. Click the first point to close it into a smooth loop, or press `Enter` to leave it open. The result is an ordinary `path`, for example:

```zyxd
path1 is path(d="M 20,60 C 31,40 41,20 60,20 S 81,60 100,60 S 121,20 140,20 S 169,40 180,60", fill=none, stroke=black)
```

### Reading `d` in plain words

`d` is short, but hard to read. ZyxDraw explains it, without changing the text:

- **In the text:** hover over `d`. A numbered list shows each step, for example "1. Start at 100, 100", "2. Straight line to 150, 50", "3. Close the shape". Lower-case (relative) steps say how far they go: "Straight line 50 right and 50 up".
- **In the Attributes:** a selected path has a **Steps of d** section with the same list. Each number has its own small field, named after what it is, as in [steps](#steps-instead-of-d) (`x`, `x1`, `hy`, `rx`, `clockwise`, ...). Changing one changes only that number in the text.
- **In the drawing:** hovering a step in either list highlights that part of the path.

This works for every command, upper and lower case, and for paths pasted from other SVG files. It does not work for `d` with calculations in `( )`.

### Editing points on the drawing

Select a path, polygon or polyline in the drawing area. Its points appear: squares on the outline, filled circles for curve control points, with dashed lines to the points they pull. Drag one and only its numbers change in the text, written with the same number of decimals. After a relative command (`l`, `q`, ...), the next one is corrected so the rest of the path stays where it was.

- **Handles follow:** dragging a point on the outline takes its curve handles along.
- **Smooth points stay smooth:** at a smooth point (its two handles in a straight line), dragging one handle turns the other to match. Hold `Alt` to drag a handle on its own and make a corner. An `S` curve's first handle has no numbers of its own, but it is shown too: dragging it turns the handle before the point, so that point always stays smooth (use **Make corner** to change it).
- **Bend a side:** drag a side of the selected path (`Ctrl` / `Cmd` + drag moves the whole path). The side becomes a `C` curve through the spot you hold, in the side's own case (`l` becomes `c`). An arc of a circle (`rx` = `ry`) stays an arc: it goes through the spot you hold, with a new radius and flags. An arc of an ellipse cannot be bent; drag its ends instead.
- **`T` control point:** a `T` has no control point of its own: it mirrors the one before. It is shown anyway; dragging it moves the `Q` control point it comes from, so every `T` after that `Q` changes too.
- **Corner or smooth:** double-click a point, or right-click it. Smooth gives it two handles in a line, along the direction from the point before to the point after; corner removes them, and a side with no handle left becomes a line again. Only the two sides around the point change.
- **Closing point:** when the last point is written on the first one before `Z`, both show as one point and move together.
- **Add a point:** click the dot in the middle of a side. On a curve, the curve is split in two and its shape stays the same.
- **Delete a point:** click it and press `Delete`. The curves on either side join into one.
- **Every command:** adding and deleting work with every command, `M L H V C S Q T A Z`, in upper case (absolute) and lower case (relative). Only the commands next to the point change, and they keep their case, so a relative path stays relative. Adding a point splits a side into two of the same kind: two lines, two curves, two arcs.
- **The rest stays as it was:** `S` and `T` copy the handle of the curve before them. When that handle changes, the `S` becomes `C` (the `T` becomes `Q`) with the same handle written out, so it draws as before. A relative command after a point that moved gets new numbers for the same reason.
- **Joining:** deleting a point joins two lines into a line and two arcs into an arc. Anything else becomes one `C` curve that keeps the outer handles: close to the old shape, not always the same.

Points cannot be dragged when `d` / `points` is not written as quoted text in that statement (for example, a parameter of a custom shape).

## Calculations in `d`

A number in `d` can be a calculation in `( )`. Inside a custom shape it can use the shape's parameters. The SVG gets the results as plain numbers. Such a path cannot have its points dragged in the drawing area.

```python
p is path(d="M 20 20 L (20 + 100) 20 L (20 + 50) (20 * 4) Z", fill=gold)
```

```svg
<path d="M 20 20 L 120 20 L 70 80 Z" fill="gold" />
```

## Errors

| Code | Error |
| ---- | ----- |
| `path()` | missing `d` |
| `path(d="M 0 0 L (width) 10")` | `width` is not a parameter here |
| `path(d="L 10 10")` | path must start with M |
| `path(d="M 10")` | M needs 2 values |
| `path(d="M 10 10 X 5 5")` | unknown command `X` |
| `close` | a step outside a path's block |
| `start(10, 10)` | a step outside a path's block |

## Notes

- Percent values inside `d` are not supported. Use pixels.
