# Polyline

Draws connected straight lines through a list of points. It is open (the last point does not connect back to the first).

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
zigzag is polyline(points="20,20 100,80 180,20", fill=none, stroke=black)
```

Equivalent SVG

```svg
<polyline points="20,20 100,80 180,20" fill="none" stroke="black" />
```

`points` is a quoted list of `x,y` pairs, the same as SVG. Points are in pixels.

## Attributes

| ZyxDraw | SVG    | Alias | Description            | Example value/Unit |
| ------- | ------ | ----- | ---------------------- | ------------------ |
| points  | points |       | List of `x,y` pairs    | "20,20 100,80"     |
| fill    | fill   |       | Fill color             | none, red          |
| stroke  | stroke |       | Line color             | black              |
| stroke-width | stroke-width | | Thickness          | 2                  |
| radius  |        |       | Rounds the inner corners (pixels); the two ends stay sharp | 20 |

Also supports all [common attributes](Common.md).

## Examples

### 1. Zigzag

```python
zigzag is polyline(points="20,20 100,80 180,20 260,80", fill=none, stroke=black, stroke-width=3)
```

```svg
<polyline points="20,20 100,80 180,20 260,80" fill="none" stroke="black" stroke-width="3" />
```

### 2. Staircase

```python
stairs is polyline(points="20,160 20,120 60,120 60,80 100,80 100,40 140,40", fill=none, stroke=navy, stroke-width=4)
```

```svg
<polyline points="20,160 20,120 60,120 60,80 100,80 100,40 140,40" fill="none" stroke="navy" stroke-width="4" />
```

### 3. Dashed

```python
p is polyline(points="20,100 120,40 220,100 320,40", fill=none, stroke=red, stroke-width=2, stroke-dasharray="6 4")
```

```svg
<polyline points="20,100 120,40 220,100 320,40" fill="none" stroke="red" stroke-width="2" stroke-dasharray="6 4" />
```

### 4. Fill on an open shape

The fill closes the area between the last and first point, but no border is drawn on that last side.

```python
p is polyline(points="20,20 120,100 220,20", fill=lightblue, stroke=black, stroke-width=2)
```

```svg
<polyline points="20,20 120,100 220,20" fill="lightblue" stroke="black" stroke-width="2" />
```

### 5. Move the whole shape

`x` / `y` move the bounding box of the points, instead of changing every point.

```python
p is polyline(x=100, y=50, points="0,0 50,50 100,0", fill=none, stroke=black)
```

```svg
<polyline points="100,50 150,100 200,50" fill="none" stroke="black" />
```

OPEN: should points be relative to the shape (as above) or to the frame?

### 6. Rounded corners

Like [polygon](Polygon.md) example 7, drawn as a `path`. The two ends are not rounded.

```python
p is polyline(points="20,160 20,40 180,40", radius=20, fill=none, stroke=black, stroke-width=3)
```

```svg
<path d="M 20 160 L 20 60 Q 20 40 40 40 L 180 40" fill="none" stroke="black" stroke-width="3" />
```

## Errors

| Code | Error |
| ---- | ----- |
| `polyline(points="20,20")` | at least 2 points needed |
| `polyline(points="20,20 100")` | odd number of values |
| `polyline(points="a,b c,d")` | not numbers |
| `polyline()` | missing `points` |

## Notes

- Without `fill=none` the default fill is black (as in SVG). OPEN: default `fill=none` for polyline.
- Percent values in `points` are not supported for now.
