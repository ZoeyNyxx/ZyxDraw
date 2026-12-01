# Ellipse

Draws an ellipse. Like a circle, but with different horizontal and vertical radius.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
oval is ellipse(rx=80, ry=40)
```

Equivalent SVG

```svg
<ellipse cx="80" cy="40" rx="80" ry="40" />
```

`x` / `y` are the top-left of the bounding box (same as [circle](Circle.md)).

## Attributes

| ZyxDraw | SVG | Alias    | Description                 | Example value/Unit |
| ------- | --- | -------- | --------------------------- | ------------------ |
| rx      | rx  | radius_x | Horizontal radius           | 5, 5px             |
| ry      | ry  | radius_y | Vertical radius             | 5, 5px             |
| x       | -   | left     | Left of bounding box        | 5, 5px, 5%         |
| y       | -   | top      | Top of bounding box         | 5, 5px, 5%         |
| cx      | cx  |          | Center x (instead of `x`)   | 5, 5px, 5%         |
| cy      | cy  |          | Center y (instead of `y`)   | 5, 5px, 5%         |

Also supports all [common attributes](Common.md).

## Examples

### 1. Radius

```python
oval is ellipse(rx=100, ry=50)
```

```svg
<ellipse cx="100" cy="50" rx="100" ry="50" />
```

### 2. Position by box

```python
oval is ellipse(x=20, y=30, rx=80, ry=40)
```

cx = 20 + 80 = 100, cy = 30 + 40 = 70

```svg
<ellipse cx="100" cy="70" rx="80" ry="40" />
```

### 3. Position by center

```python
oval is ellipse(cx=200, cy=100, rx=120, ry=60)
```

```svg
<ellipse cx="200" cy="100" rx="120" ry="60" />
```

### 4. Fill and stroke

```python
oval is ellipse(cx=200, cy=100, rx=120, ry=60, fill=lightgreen, stroke=darkgreen, stroke-width=4)
```

```svg
<ellipse cx="200" cy="100" rx="120" ry="60" fill="lightgreen" stroke="darkgreen" stroke-width="4" />
```

### 5. Same radius is a circle

```python
round is ellipse(cx=100, cy=100, rx=50, ry=50)
```

```svg
<ellipse cx="100" cy="100" rx="50" ry="50" />
```

### 6. Nested ellipses

```python
outer is ellipse(cx=200, cy=100, rx=150, ry=80, fill=orange)
middle is ellipse(cx=200, cy=100, rx=100, ry=50, fill=gold)
inner is ellipse(cx=200, cy=100, rx=50, ry=25, fill=yellow)
```

```svg
<ellipse cx="200" cy="100" rx="150" ry="80" fill="orange" />
<ellipse cx="200" cy="100" rx="100" ry="50" fill="gold" />
<ellipse cx="200" cy="100" rx="50" ry="25" fill="yellow" />
```

### 7. Percent position

```python
oval is ellipse(left=10%, top=20%, rx=80, ry=40)
```

x = 40, y = 40, so cx = 120, cy = 80

```svg
<ellipse cx="120" cy="80" rx="80" ry="40" />
```

## Errors

| Code | Error |
| ---- | ----- |
| `ellipse(x=10, cx=50, rx=5, ry=5)` | `x` and `cx` are the same axis |
| `ellipse(rx=-5, ry=5)` | radius must be 0 or more |
| `ellipse(rx=10%, ry=5)` | percent is not supported for radius |

## Notes

- If only `rx` is given, `ry` takes the same value (a circle). OPEN: or is a missing `ry` an error?
