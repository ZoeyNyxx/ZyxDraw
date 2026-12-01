# Line

Draws a straight line. It can also connect two shapes and act as an arrow.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

```python
l is line(x1=20, y1=20, x2=200, y2=100)
```

Equivalent SVG

```svg
<line x1="20" y1="20" x2="200" y2="100" stroke="black" />
```

A line has a black `stroke` by default. In SVG a line without `stroke` is invisible.

## Attributes

| ZyxDraw | SVG | Alias | Description                         | Example value/Unit |
| ------- | --- | ----- | ----------------------------------- | ------------------ |
| x1, y1  | x1, y1 |    | Start point                         | 5, 5px, 5%         |
| x2, y2  | x2, y2 |    | End point                           | 5, 5px, 5%         |
| from    | -   |       | Start at a shape                    | a, server1.box     |
| to      | -   |       | End at a shape                      | b                  |
| arrow   | marker-start / marker-end | | `none`, `end`, `start`, `both` | end   |
| label   | -   |       | Text in the middle of the line      | "SQL"              |
| stroke  | stroke |    | Line color                          | black              |
| stroke-width | stroke-width | | Thickness                     | 2                  |

Also supports the [common attributes](Common.md) that apply to a stroke (`stroke-dasharray`, `opacity`, `style`).

Use either points (`x1`..`y2`) or shapes (`from` / `to`), not both on the same end.

## Examples

### 1. Points

```python
l is line(x1=20, y1=20, x2=300, y2=20)
```

```svg
<line x1="20" y1="20" x2="300" y2="20" stroke="black" />
```

### 2. Color and thickness

```python
l is line(x1=20, y1=20, x2=300, y2=100, stroke=red, stroke-width=5)
```

```svg
<line x1="20" y1="20" x2="300" y2="100" stroke="red" stroke-width="5" />
```

### 3. Dashed

```python
l is line(x1=20, y1=50, x2=300, y2=50, stroke=blue, stroke-width=3, stroke-dasharray="10 5")
```

```svg
<line x1="20" y1="50" x2="300" y2="50" stroke="blue" stroke-width="3" stroke-dasharray="10 5" />
```

### 4. Percent

```python
l is line(x1=10%, y1=50%, x2=90%, y2=50%)
```

```svg
<line x1="40" y1="100" x2="360" y2="100" stroke="black" />
```

### 5. Arrow

```python
l is line(x1=20, y1=50, x2=300, y2=50, arrow=end)
```

```svg
<defs>
  <marker id="arrow-end" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
    <polygon points="0 0, 10 3.5, 0 7" fill="black" />
  </marker>
</defs>
<line x1="20" y1="50" x2="300" y2="50" stroke="black" marker-end="url(#arrow-end)" />
```

### 6. Connect two shapes

```python
a is rect(x=20, y=70, width=100, height=60, fill=lightblue)
b is rect(right-of=a 120, y=70, width=100, height=60, fill=lightgreen)
line(from=a, to=b, arrow=end)
```

b.x = 20 + 100 + 120 = 240. The line runs from the right edge of `a` (120, 100) to the left edge of `b` (240, 100).

```svg
<defs>
  <marker id="arrow-end" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
    <polygon points="0 0, 10 3.5, 0 7" fill="black" />
  </marker>
</defs>
<rect x="20" y="70" width="100" height="60" fill="lightblue" />
<rect x="240" y="70" width="100" height="60" fill="lightgreen" />
<line x1="120" y1="100" x2="240" y2="100" stroke="black" marker-end="url(#arrow-end)" />
```

### 7. Label

```python
a is rect(x=20, y=70, width=100, height=60, fill=lightblue)
b is rect(right-of=a 120, y=70, width=100, height=60, fill=lightgreen)
line(from=a, to=b, arrow=end, label="SQL")
```

The label sits at the middle of the line (180, 100), centered, slightly above.

```svg
<defs>
  <marker id="arrow-end" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
    <polygon points="0 0, 10 3.5, 0 7" fill="black" />
  </marker>
</defs>
<rect x="20" y="70" width="100" height="60" fill="lightblue" />
<rect x="240" y="70" width="100" height="60" fill="lightgreen" />
<line x1="120" y1="100" x2="240" y2="100" stroke="black" marker-end="url(#arrow-end)" />
<text x="180" y="94" text-anchor="middle">SQL</text>
```

## Errors

| Code | Error |
| ---- | ----- |
| `line(from=a, to=b)` where `a` does not exist | unknown shape `a` |
| `line(from=a, x1=10, to=b)` | `from` and `x1` set the same end |
| `line(from=a)` | missing end: give `to` or `x2` / `y2` |
| `line(arrow=big)` | `arrow` must be none, end, start or both |

## Notes

- OPEN: when connecting shapes, which side does the line attach to? Suggested: a straight line between the two centers, cut at each shape's border. Later: `from=a.right` to choose a side.
- OPEN: elbow (right-angle) routing.
