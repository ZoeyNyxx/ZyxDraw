# Group

Puts several shapes together so they can be positioned, styled and layered as one.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

Attributes go in `( )`. Children go in an indented block after `:`.

```python
server is group(x=100, y=50):
  box is rect(width=200, height=100, fill=lightgray)
  title is text("API Server", x=10, y=10)
```

Equivalent SVG

```svg
<g transform="translate(100,50)">
  <rect width="200" height="100" fill="lightgray" />
  <text x="10" y="10" dominant-baseline="hanging">API Server</text>
</g>
```

Children are positioned from the group's top-left corner.

## Attributes

| ZyxDraw | SVG       | Alias | Description                       | Example value/Unit |
| ------- | --------- | ----- | --------------------------------- | ------------------ |
| x       | transform | left  | Distance from y-axis              | 5, 5px, 5%         |
| y       | transform | top   | Distance from x-axis              | 5, 5px, 5%         |
| width   | -         |       | Size, needed if children use `%`  | 5, 5px, 5%         |
| height  | -         |       | Size, needed if children use `%`  | 5, 5px, 5%         |

Also supports all [common attributes](Common.md). `fill`, `stroke` and `opacity` on a group apply to children that do not set their own.

## Examples

### 1. Move several shapes together

```python
pair is group(x=200, y=20):
  a is circle(r=20, fill=red)
  b is circle(right-of=a 10, r=20, fill=blue)
```

b.x = 40 + 10 = 50, so cx = 70 inside the group.

```svg
<g transform="translate(200,20)">
  <circle cx="20" cy="20" r="20" fill="red" />
  <circle cx="70" cy="20" r="20" fill="blue" />
</g>
```

### 2. Shared style

```python
icons is group(x=20, y=20, fill=orange, stroke=black, stroke-width=2):
  a is rect(width=40, height=40)
  b is circle(x=60, r=20)
  c is circle(x=120, r=20, fill=green)
```

`c` sets its own `fill`, which wins over the group.

```svg
<g transform="translate(20,20)" fill="orange" stroke="black" stroke-width="2">
  <rect width="40" height="40" />
  <circle cx="80" cy="20" r="20" />
  <circle cx="140" cy="20" r="20" fill="green" />
</g>
```

### 3. Percent inside a group

The group needs a size so `%` has something to refer to.

```python
panel is group(x=20, y=20, width=200, height=100):
  bg is rect(width=100%, height=100%, fill=lightgray)
  bar is rect(left=10%, top=10%, width=80%, height=20%, fill=steelblue)
```

```svg
<g transform="translate(20,20)">
  <rect width="200" height="100" fill="lightgray" />
  <rect x="20" y="10" width="160" height="20" fill="steelblue" />
</g>
```

### 4. Nested groups

```python
outer is group(x=20, y=20):
  frame is rect(width=300, height=150, fill=none, stroke=black)
  inner is group(x=20, y=20):
    dot is circle(r=15, fill=red)
```

```svg
<g transform="translate(20,20)">
  <rect width="300" height="150" fill="none" stroke="black" />
  <g transform="translate(20,20)">
    <circle cx="15" cy="15" r="15" fill="red" />
  </g>
</g>
```

### 5. Same child names in different groups

Names only have to be unique inside the same group. Refer to a child with its full path.

```python
server1 is group(x=20, y=20):
  box is rect(width=100, height=60, fill=lightblue)
server2 is group(right-of=server1 80, y=20):
  box is rect(width=100, height=60, fill=lightgreen)
line(from=server1.box, to=server2.box, arrow=end)
```

server2.x = 20 + 100 + 80 = 200. The line runs from (120, 50) to (200, 50).

```svg
<defs>
  <marker id="arrow-end" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
    <polygon points="0 0, 10 3.5, 0 7" fill="black" />
  </marker>
</defs>
<g transform="translate(20,20)">
  <rect width="100" height="60" fill="lightblue" />
</g>
<g transform="translate(200,20)">
  <rect width="100" height="60" fill="lightgreen" />
</g>
<line x1="120" y1="50" x2="200" y2="50" stroke="black" marker-end="url(#arrow-end)" />
```

### 6. Drawing order

A group is drawn as one unit: all its children together, above earlier shapes and below later ones. For whole parts of a drawing (background, labels), see [Layer](Layer.md).

```python
bg is rect(x=0, y=0, width=200, height=100, fill=lightgray)
top is group(x=50, y=30):
  a is rect(width=80, height=50, fill=red)
  b is rect(x=40, y=20, width=80, height=50, fill=blue)
last is circle(cx=60, cy=40, r=15, fill=yellow)
```

```svg
<rect x="0" y="0" width="200" height="100" fill="lightgray" />
<g transform="translate(50,30)">
  <rect width="80" height="50" fill="red" />
  <rect x="40" y="20" width="80" height="50" fill="blue" />
</g>
<circle cx="60" cy="40" r="15" fill="yellow" />
```

## Grouping in the drawing area

Select several shapes (`Shift`+click, or drag a box on empty space), then press `Ctrl+G` (`Cmd+G` on Mac) or right-click → **Group**. The shapes are moved into a new `group1 is group():` block, written where the frontmost of them was. Nothing moves on the canvas: the group has no position of its own, and percent values of the shapes become pixels (a group without a size has nothing to take a percent of).

**Ungroup** (`Ctrl+Shift+G`, or right-click → **Ungroup**) does the reverse: the shapes replace the group, the group's position is added to theirs, and its colors and fonts are written on the shapes that do not set their own. A group with `rotate`, `scale` or `clip-path` is not ungrouped (that would be lost); remove those first.

## Errors

| Code | Error |
| ---- | ----- |
| group with `%` children but no `width` / `height` | percent needs a group with a known size |
| `g is group(x=10):` with nothing indented below | empty group (warning) |
| child indented with mixed tabs and spaces | inconsistent indentation |
| two children named `box` in the same group | duplicate name `box` in `server1` |

## Notes

- A group without `width` / `height` has no size of its own, so `right-of` / `below` on a group use the bounding box of its children. OPEN: confirm this.
