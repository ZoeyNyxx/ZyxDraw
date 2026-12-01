# Rect

Draws a rectangle.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
rectangle_name is rect(
  width=200
  height=100
)
```

It can be written in single line as

```python
rectangle_name is rect(width=200, height=100)
```

Equivalent SVG

```svg
<rect width="200" height="100" />
```

The name is optional: `rect(width=200, height=100)`.

## Attributes

| ZyxDraw | SVG    | Alias    | Description          | Example value/Unit |
| ------- | ------ | -------- | -------------------- | ------------------ |
| width   | width  |          | Width                | 5, 5px, 5%         |
| height  | height |          | Height               | 5, 5px, 5%         |
| x       | x      | left     | Distance from y-axis | 5, 5px, 5%         |
| y       | y      | top      | Distance from x-axis | 5, 5px, 5%         |
| right   | -      |          | Distance from right edge of parent | 5, 5px, 5% |
| bottom  | -      |          | Distance from bottom edge of parent | 5, 5px, 5% |
| rx      | rx     | radius_x | Corner radius (horizontal) | 5, 5px       |
| ry      | ry     | radius_y | Corner radius (vertical)   | 5, 5px       |
| radius  | -      |          | Set both rx and ry   | 5, 5px             |
| fill    | fill   |          | Fill color           | red, #f00          |

Also supports all [common attributes](Common.md): `stroke`, `stroke-width`, `opacity`, `style`, anchors (`right-of`, `below`, ...).

## Examples

### 1. Size

```python
box is rect(width=200, height=100)
```

```svg
<rect width="200" height="100" />
```

### 2. Position

```python
box is rect(x=20, y=30, width=200, height=100)
```

`left` / `top` mean the same as `x` / `y`.

```python
box is rect(left=20, top=30, width=200, height=100)
```

```svg
<rect x="20" y="30" width="200" height="100" />
```

### 3. Fill and stroke

```python
box is rect(width=200, height=100, fill=lightblue, stroke=navy, stroke-width=4)
```

```svg
<rect width="200" height="100" fill="lightblue" stroke="navy" stroke-width="4" />
```

### 4. Opacity

```python
box is rect(width=200, height=100, fill=red, opacity=0.4)
box2 is rect(x=100, y=50, width=200, height=100, fill=blue, fill-opacity=0.4, stroke=black)
```

```svg
<rect width="200" height="100" fill="red" opacity="0.4" />
<rect x="100" y="50" width="200" height="100" fill="blue" fill-opacity="0.4" stroke="black" />
```

### 5. Rounded corners

```python
a is rect(width=100, height=60, radius=15)
b is rect(x=120, width=100, height=60, rx=30, ry=10)
c is rect(x=240, width=100, height=60, rx=20)
```

`rx` alone also sets `ry` (same as SVG).

```svg
<rect width="100" height="60" rx="15" ry="15" />
<rect x="120" width="100" height="60" rx="30" ry="10" />
<rect x="240" width="100" height="60" rx="20" />
```

### 6. Dashed border

```python
box is rect(width=200, height=100, fill=none, stroke=black, stroke-width=2, stroke-dasharray="8 4")
```

```svg
<rect width="200" height="100" fill="none" stroke="black" stroke-width="2" stroke-dasharray="8 4" />
```

### 7. Percent (of the frame, 400 x 200)

```python
box is rect(left=10%, top=10%, width=50%, height=40%)
```

```svg
<rect x="40" y="20" width="200" height="80" />
```

### 8. From the right and bottom edge

```python
box is rect(right=20, bottom=20, width=100, height=50)
```

x = 400 - 20 - 100 = 280, y = 200 - 20 - 50 = 130

```svg
<rect x="280" y="130" width="100" height="50" />
```

### 9. Stretch (left + right sets the width)

```python
bar is rect(left=10%, right=10%, top=20, height=60)
```

width = 400 - 40 - 40 = 320

```svg
<rect x="40" y="20" width="320" height="60" />
```

### 10. Relative to another shape

```python
a is rect(x=20, y=20, width=100, height=60, fill=lightblue)
b is rect(right-of=a 40, y=20, width=100, height=60, fill=orange)
c is rect(below=a 20, x=20, width=100, height=60, fill=lightgreen)
```

b.x = 20 + 100 + 40 = 160, c.y = 20 + 60 + 20 = 100

```svg
<rect x="20" y="20" width="100" height="60" fill="lightblue" />
<rect x="160" y="20" width="100" height="60" fill="orange" />
<rect x="20" y="100" width="100" height="60" fill="lightgreen" />
```

### 11. Overlap (later is on top)

```python
back is rect(x=20, y=20, width=120, height=80, fill=red)
front is rect(x=80, y=60, width=120, height=80, fill=blue)
```

```svg
<rect x="20" y="20" width="120" height="80" fill="red" />
<rect x="80" y="60" width="120" height="80" fill="blue" />
```

### 12. Style

```python
card is style(fill=white, stroke=gray, stroke-width=2, radius=8)

a is rect(width=100, height=60, style=card)
b is rect(x=120, width=100, height=60, style=card, fill=yellow)
```

A shape's own attribute (`fill=yellow`) wins over the style.

```svg
<rect width="100" height="60" fill="white" stroke="gray" stroke-width="2" rx="8" ry="8" />
<rect x="120" width="100" height="60" fill="yellow" stroke="gray" stroke-width="2" rx="8" ry="8" />
```

## Errors

| Code | Error |
| ---- | ----- |
| `rect(x=10, left=20)` | `x` and `left` are the same axis |
| `rect(x=10, right-of=a 20)` | absolute and relative position on the same axis |
| `rect(right-of=a 10, left-of=b 10)` | conflicting anchors |
| `rect(left=10, right=10, width=100)` | stretch conflicts with `width` |
| `rect(width=-5)` | width must be 0 or more |
| `rect(width=abc)` | not a number |
| `a is rect(right-of=a 10)` | circular anchor: a -> a |
| `rect(colour=red)` | unknown attribute `colour` |

## Notes

- The default look (no fill given) follows SVG: black fill, no border. OPEN: a nicer default for diagrams (for example white fill, black border).
