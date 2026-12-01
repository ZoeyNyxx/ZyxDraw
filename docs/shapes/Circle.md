# Circle

Draws a circle.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
dot is circle(r=50)
```

Equivalent SVG

```svg
<circle cx="50" cy="50" r="50" />
```

By default `x` / `y` are the top-left of the circle's bounding box (like every other shape), so a circle with `r=50` and no position fills the box from (0, 0) to (100, 100).

## Attributes

| ZyxDraw | SVG | Alias | Description                    | Example value/Unit |
| ------- | --- | ----- | ------------------------------ | ------------------ |
| r       | r   | radius | Radius                        | 5, 5px             |
| x       | -   | left  | Left of bounding box           | 5, 5px, 5%         |
| y       | -   | top   | Top of bounding box            | 5, 5px, 5%         |
| cx      | cx  | center_x | Center x (instead of `x`)      | 5, 5px, 5%         |
| cy      | cy  | center_y | Center y (instead of `y`)      | 5, 5px, 5%         |

Also supports all [common attributes](Common.md).

## Examples

### 1. Radius

```python
dot is circle(r=40)
```

```svg
<circle cx="40" cy="40" r="40" />
```

### 2. Position by box (x, y)

```python
dot is circle(x=20, y=30, r=40)
```

cx = 20 + 40 = 60, cy = 30 + 40 = 70

```svg
<circle cx="60" cy="70" r="40" />
```

### 3. Position by center (cx, cy)

```python
dot is circle(cx=100, cy=80, r=40)
```

```svg
<circle cx="100" cy="80" r="40" />
```

### 4. Fill and stroke

```python
dot is circle(cx=100, cy=100, r=60, fill=gold, stroke=orange, stroke-width=6)
```

```svg
<circle cx="100" cy="100" r="60" fill="gold" stroke="orange" stroke-width="6" />
```

### 5. Traffic light

```python
body is rect(x=20, y=10, width=60, height=180, radius=10, fill=#333)
red is circle(cx=50, cy=45, r=20, fill=red)
yellow is circle(cx=50, cy=100, r=20, fill=yellow)
green is circle(cx=50, cy=155, r=20, fill=green)
```

```svg
<rect x="20" y="10" width="60" height="180" rx="10" ry="10" fill="#333" />
<circle cx="50" cy="45" r="20" fill="red" />
<circle cx="50" cy="100" r="20" fill="yellow" />
<circle cx="50" cy="155" r="20" fill="green" />
```

### 6. Percent position

```python
dot is circle(left=25%, top=25%, r=40)
```

x = 100, y = 50, so cx = 140, cy = 90

```svg
<circle cx="140" cy="90" r="40" />
```

### 7. Relative to another shape

```python
a is circle(x=20, y=20, r=30, fill=red)
b is circle(right-of=a 20, y=20, r=30, fill=blue)
```

b.x = 20 + 60 + 20 = 100, so cx = 130

```svg
<circle cx="50" cy="50" r="30" fill="red" />
<circle cx="130" cy="50" r="30" fill="blue" />
```

## Errors

| Code | Error |
| ---- | ----- |
| `circle(x=10, cx=50, r=5)` | `x` and `cx` are the same axis |
| `circle(r=-5)` | radius must be 0 or more |
| `circle(r=10%)` | percent is not supported for `r` |
| `circle(width=10)` | unknown attribute `width` (use `r`) |

## Notes

- OPEN: should `x` / `y` mean the top-left of the box (suggested, so anchors like `right-of` work the same on every shape) or the center, as in SVG?
