# Pattern

Hatching, a cross-hatch, a grid or dots, repeated over a shape (like SVG `pattern`). Define it once with a name, then use the name as a color: `fill=hatch`, `stroke=hatch`, or `canvas(background=paper)`.

Patterns are handy in diagrams: a hatched wall, a zone that is "not built yet", or areas told apart in a note printed in black and white.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
hatch is pattern(color=gray)
wall is rect(x=20, y=20, width=120, height=80, fill=hatch, stroke=gray)
```

Equivalent SVG

```svg
<defs>
  <pattern id="hatch" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
    <line x1="0" y1="4" x2="8" y2="4" stroke="gray" stroke-width="1" />
  </pattern>
</defs>
<rect x="20" y="20" width="120" height="80" fill="url(#hatch)" stroke="gray" />
```

**A pattern keeps its size.** Unlike a gradient, it does not stretch over the shape: lines are `gap` pixels apart on a small box and on the whole canvas.

## Attributes

| ZyxDraw | SVG | Description | Example value |
| ------- | --- | ----------- | ------------- |
| type | the shapes in the tile | `lines` (default), `cross` (lines both ways), `grid` (a cross-hatch, not turned), `dots` | grid |
| color | `stroke` / `fill` in the tile | Color of the lines or dots. Default black | gray |
| background | a `rect` in the tile | Color between the lines or dots. Default: none, so what is behind shows through | #f4f8fe |
| gap | width, height | Distance between the lines or dots, in pixels. Default 8 | 10 |
| size | stroke-width / r | Line width, or the radius of a dot, in pixels. Default 1 (dots: 2) | 2 |
| angle | patternTransform | Turns the pattern, in degrees, clockwise. Default 45 for `lines` and `cross`, 0 for `grid` and `dots` | 0 |

## Examples

### 1. Squared paper

```python
paper is pattern(type=grid, color=#9db7e0, gap=10, background=#f4f8fe)
sheet is rect(x=20, y=20, width=200, height=120, fill=paper, stroke=#9db7e0)
```

```svg
<defs>
  <pattern id="paper" patternUnits="userSpaceOnUse" width="10" height="10">
    <rect width="10" height="10" fill="#f4f8fe" />
    <line x1="0" y1="5" x2="10" y2="5" stroke="#9db7e0" stroke-width="1" />
    <line x1="5" y1="0" x2="5" y2="10" stroke="#9db7e0" stroke-width="1" />
  </pattern>
</defs>
<rect x="20" y="20" width="200" height="120" fill="url(#paper)" stroke="#9db7e0" />
```

### 2. Dots

```python
dots is pattern(type=dots, color=steelblue, gap=10, size=2)
zone is circle(cx=100, cy=100, r=60, fill=dots, stroke=steelblue)
```

```svg
<defs>
  <pattern id="dots" patternUnits="userSpaceOnUse" width="10" height="10">
    <circle cx="5" cy="5" r="2" fill="steelblue" />
  </pattern>
</defs>
<circle cx="100" cy="100" r="60" fill="url(#dots)" stroke="steelblue" />
```

### 3. A cross-hatch in a style

A pattern works wherever a color does: `stroke`, a style, or a parameter of a custom shape.

```python
mesh is pattern(type=cross, color=#c25a24, gap=6)
fence is style(fill=mesh, stroke=#c25a24)
yard is rect(x=20, y=20, width=160, height=60, style=fence)
```

```svg
<defs>
  <pattern id="mesh" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
    <line x1="0" y1="3" x2="6" y2="3" stroke="#c25a24" stroke-width="1" />
    <line x1="3" y1="0" x2="3" y2="6" stroke="#c25a24" stroke-width="1" />
  </pattern>
</defs>
<rect x="20" y="20" width="160" height="60" fill="url(#mesh)" stroke="#c25a24" />
```

### 4. Lined paper

`angle=0` gives level lines.

```python
rows is pattern(angle=0, gap=6, color=#888)
notes is rect(x=20, y=20, width=200, height=60, fill=rows)
```

```svg
<defs>
  <pattern id="rows" patternUnits="userSpaceOnUse" width="6" height="6">
    <line x1="0" y1="3" x2="6" y2="3" stroke="#888" stroke-width="1" />
  </pattern>
</defs>
<rect x="20" y="20" width="200" height="60" fill="url(#rows)" />
```

## Errors

| Code | Error |
| ---- | ----- |
| `pattern(type=lines)` | a pattern needs a name |
| `p is pattern(type=stripes)` | `type` must be `lines`, `cross`, `grid` or `dots` |
| `p is pattern(gap=0)` | `gap` must be more than 0 |
| `p is pattern(size=-1)` | `size` cannot be below 0 |
| `p is pattern(width=3)` | unknown attribute `width` |

## Notes

- Patterns are defined at the top level of a file, and a library can export them like gradients. A custom shape from a library can use the patterns of its own file and of the file that uses it.
- Only patterns that are used are written to the SVG.
- The pattern starts at the corner of the canvas, or of the group or custom shape it is used in, so two shapes side by side line up. Turning or scaling a group turns or scales its patterns too.
- A gradient and a pattern should not share a name: the gradient wins.
