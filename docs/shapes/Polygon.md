# Polygon

Draws a closed shape from a list of points. The last point connects back to the first.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
triangle is polygon(points="100,20 180,160 20,160")
```

Equivalent SVG

```svg
<polygon points="100,20 180,160 20,160" />
```

`points` is a quoted list of `x,y` pairs, the same as SVG. Points are in pixels.

## Attributes

| ZyxDraw | SVG    | Alias | Description         | Example value/Unit |
| ------- | ------ | ----- | ------------------- | ------------------ |
| points  | points |       | List of `x,y` pairs | "100,20 180,160"   |
| fill    | fill   |       | Fill color          | red                |
| radius  |        |       | Rounds every corner (pixels) | 10        |

Also supports all [common attributes](Common.md).

## Examples

### 1. Triangle

```python
triangle is polygon(points="100,20 180,160 20,160", fill=lightblue, stroke=navy, stroke-width=3)
```

```svg
<polygon points="100,20 180,160 20,160" fill="lightblue" stroke="navy" stroke-width="3" />
```

### 2. Diamond (decision box)

```python
decision is polygon(points="100,10 180,60 100,110 20,60", fill=lightyellow, stroke=black, stroke-width=2)
```

```svg
<polygon points="100,10 180,60 100,110 20,60" fill="lightyellow" stroke="black" stroke-width="2" />
```

### 3. Hexagon

```python
hex is polygon(points="60,10 140,10 180,80 140,150 60,150 20,80", fill=lightgreen, stroke=darkgreen, stroke-width=3)
```

```svg
<polygon points="60,10 140,10 180,80 140,150 60,150 20,80" fill="lightgreen" stroke="darkgreen" stroke-width="3" />
```

### 4. Star

```python
star is polygon(points="100,10 40,198 190,78 10,78 160,198", fill=gold, stroke=orange, stroke-width=5)
```

By default a star's center overlaps itself. SVG fills the overlap in the middle as well (`fill-rule="nonzero"`).

```svg
<polygon points="100,10 40,198 190,78 10,78 160,198" fill="gold" stroke="orange" stroke-width="5" />
```

### 5. Star with a hole

```python
star is polygon(points="100,10 40,198 190,78 10,78 160,198", fill=gold, fill-rule=evenodd)
```

```svg
<polygon points="100,10 40,198 190,78 10,78 160,198" fill="gold" fill-rule="evenodd" />
```

### 6. Move the whole shape

```python
triangle is polygon(x=200, y=20, points="50,0 100,100 0,100", fill=red)
```

```svg
<polygon points="250,20 300,120 200,120" fill="red" />
```

OPEN: should points be relative to the shape (as above) or to the frame?

### 7. Rounded corners

`radius` cuts each corner back by that many pixels along both sides (at most half of a side) and joins them with a curve. The corner itself is the curve's control point. SVG has no rounded polygon, so the result is a `path`.

```python
ell is polygon(points="20,20 120,20 120,60 60,60 60,140 20,140", radius=10, fill=lightblue, stroke=navy, stroke-width=2)
```

```svg
<path d="M 20 30 Q 20 20 30 20 L 110 20 Q 120 20 120 30 L 120 50 Q 120 60 110 60 L 70 60 Q 60 60 60 70 L 60 130 Q 60 140 50 140 L 30 140 Q 20 140 20 130 Z" fill="lightblue" stroke="navy" stroke-width="2" />
```

### 8. Calculations in points

A number in `points` can be a calculation in `( )`, as in other attributes. Inside a [custom shape](../language.md#custom-shapes-and-libraries) it can use the shape's parameters, so points can follow its size or be aimed with a parameter. The SVG gets the results as plain numbers.

```python
tip is polygon(points="20,20 (20 + 100),20 (20 + 100 / 2),(20 * 4)", fill=gold)
```

```svg
<polygon points="20,20 120,20 70,80" fill="gold" />
```

Points written with calculations cannot be dragged in the drawing area, so the calculations are kept.

## Errors

| Code | Error |
| ---- | ----- |
| `polygon(points="20,20 100,80")` | at least 3 points needed |
| `polygon(points="0,0 (size),0 5,5")` | `size` is not a parameter here |
| `polygon(points="0,0 (10 + 5,0 5,5")` | missing `)` |
| `polygon(points="0,0 (),0 5,5")` | empty `( )` |
| `polygon(points="20,20 100")` | odd number of values |
| `polygon()` | missing `points` |

## Notes

- `fill-rule` (`nonzero` or `evenodd`) is the same as in SVG.
- Percent values in `points` are not supported for now, also inside calculations.
