# Gradient

A color that blends from one color into another (like SVG `linearGradient` and `radialGradient`). Define it once with a name, then use the name as a color: `fill=sky`, `stroke=sky`, or `canvas(background=sky)`.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

Two colors:

```python
sky is gradient(from=white, to=steelblue, angle=90)
box is rect(width=200, height=100, fill=sky)
```

Equivalent SVG

```svg
<defs>
  <linearGradient id="sky" x1="0.5" y1="0" x2="0.5" y2="1">
    <stop offset="0%" stop-color="white" />
    <stop offset="100%" stop-color="steelblue" />
  </linearGradient>
</defs>
<rect x="0" y="0" width="200" height="100" fill="url(#sky)" />
```

More colors: indent `stop(...)` lines below `:`.

```
sunset is gradient(angle=90):
  stop(offset=0%, color=purple)
  stop(offset=60%, color=crimson)
  stop(offset=100%, color=gold)
```

**A gradient stretches over the box of each shape that uses it.** The same `sky` goes from top to bottom of a small circle and of the whole canvas.

## Attributes

| ZyxDraw | SVG | Description | Example value |
| ------- | --- | ----------- | ------------- |
| type   | `linearGradient` / `radialGradient` | `linear` (default) or `radial` (from a center outwards) | radial |
| from   | first `stop` | Color at the start (offset 0%) | white |
| to     | last `stop` | Color at the end (offset 100%) | #336699 |
| angle  | x1, y1, x2, y2 | Linear: direction in degrees, clockwise. 0 = left to right (default), 90 = top to bottom, 45 = top-left to bottom-right corner | 90 |
| cx, cy | cx, cy | Radial: center, a percent (or 0 to 1) of the shape's box. Default 50% | 30% |
| r      | r | Radial: radius, a percent (or 0 to 1) of the box. Default 50% | 70% |
| fx, fy | fx, fy | Radial: where the first color is brightest (default: the center) | 35% |
| spread | spreadMethod | Past the ends: `pad` (default, keep the end colors), `reflect`, `repeat` | reflect |

### `stop` (inside the block)

| ZyxDraw | SVG | Alias | Description | Example value |
| ------- | --- | ----- | ----------- | ------------- |
| offset  | offset | | Where along the gradient: 0% to 100% (or 0 to 1). Required | 40% |
| color   | stop-color | stop-color | The color there. Required | gold |
| opacity | stop-opacity | stop-opacity | 0 (see-through) to 1 | 0.5 |

`from`, the `stop` lines and `to` can be combined. Stops are sorted by `offset`.

## Examples

### 1. Left to right (the default)

```python
fade is gradient(from=orange, to=crimson)
bar is rect(x=20, y=20, width=200, height=40, fill=fade)
```

```svg
<defs>
  <linearGradient id="fade" x1="0" y1="0.5" x2="1" y2="0.5">
    <stop offset="0%" stop-color="orange" />
    <stop offset="100%" stop-color="crimson" />
  </linearGradient>
</defs>
<rect x="20" y="20" width="200" height="40" fill="url(#fade)" />
```

### 2. A sky for the whole canvas

```python
canvas(width=400, height=200, background=sky)
sky is gradient(from=#7a2a5a, to=#f6c3a8, angle=90)
```

```svg
<defs>
  <linearGradient id="sky" x1="0.5" y1="0" x2="0.5" y2="1">
    <stop offset="0%" stop-color="#7a2a5a" />
    <stop offset="100%" stop-color="#f6c3a8" />
  </linearGradient>
</defs>
<rect width="400" height="200" fill="url(#sky)" />
```

### 3. Three colors

```python
sunset is gradient(angle=90):
  stop(offset=0%, color=purple)
  stop(offset=60%, color=crimson)
  stop(offset=100%, color=gold)
band is rect(x=20, y=20, width=80, height=160, fill=sunset)
```

```svg
<defs>
  <linearGradient id="sunset" x1="0.5" y1="0" x2="0.5" y2="1">
    <stop offset="0%" stop-color="purple" />
    <stop offset="60%" stop-color="crimson" />
    <stop offset="100%" stop-color="gold" />
  </linearGradient>
</defs>
<rect x="20" y="20" width="80" height="160" fill="url(#sunset)" />
```

### 4. A round, shiny ball

The light spot is up and to the left of the center.

```python
shine is gradient(type=radial, from=white, to=steelblue, fx=35%, fy=35%, r=60%)
ball is circle(cx=100, cy=100, r=60, fill=shine)
```

```svg
<defs>
  <radialGradient id="shine" r="60%" fx="35%" fy="35%">
    <stop offset="0%" stop-color="white" />
    <stop offset="100%" stop-color="steelblue" />
  </radialGradient>
</defs>
<circle cx="100" cy="100" r="60" fill="url(#shine)" />
```

### 5. A soft glow

A color that fades to see-through (`opacity=0`) makes a glow without blur.

```python
glow is gradient(type=radial):
  stop(offset=0%, color=gold, opacity=0.9)
  stop(offset=100%, color=gold, opacity=0)
light is circle(cx=200, cy=100, r=80, fill=glow)
```

```svg
<defs>
  <radialGradient id="glow">
    <stop offset="0%" stop-color="gold" stop-opacity="0.9" />
    <stop offset="100%" stop-color="gold" stop-opacity="0" />
  </radialGradient>
</defs>
<circle cx="200" cy="100" r="80" fill="url(#glow)" />
```

### 6. Outline, style and custom shape

A gradient works wherever a color does: `stroke`, a style, or a parameter of a custom shape.

```python
metal is gradient(from=#eeeeee, to=#555555, angle=90)
shiny is style(stroke=metal, stroke-width=6)
frame is rect(x=20, y=20, width=120, height=80, fill=none, style=shiny)
```

```svg
<defs>
  <linearGradient id="metal" x1="0.5" y1="0" x2="0.5" y2="1">
    <stop offset="0%" stop-color="#eeeeee" />
    <stop offset="100%" stop-color="#555555" />
  </linearGradient>
</defs>
<rect x="20" y="20" width="120" height="80" fill="none" stroke="url(#metal)" stroke-width="6" />
```

## In the drawing area

Select shapes and use the fill or stroke button in the toolbar: the gradients of the file are listed there. The Attributes (bottom panel) suggest them too.

## Errors

| Code | Error |
| ---- | ----- |
| `g is gradient(from=red)` | a gradient needs two colors |
| `gradient(from=red, to=blue)` | a gradient needs a name |
| `g is gradient(from=red, to=blue, size=3)` | unknown attribute `size` |
| `g is gradient(from=red, to=blue, angle=up)` | `angle` must be a number |
| `g is gradient(from=red, to=blue):` + `  stop(color=red)` | a stop needs `offset` and `color` |

## Notes

- Gradients are defined at the top level of a file. A custom shape from a library can use the gradients of its own file and of the file that uses it.
- Only gradients that are used are written to the SVG.
- `cx`, `cy`, `r`, `fx`, `fy` are given in the box of the shape, as in SVG (`gradientUnits="objectBoundingBox"`). On a wide shape a circle becomes an oval, and `angle` follows the box's proportions.
- A straight horizontal or vertical `line` has a box with no height (or width), so a gradient on its stroke does not show (SVG behavior). Use a thin `rect` or a `path` instead.
