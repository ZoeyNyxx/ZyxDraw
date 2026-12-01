# Layer

A layer holds a part of the drawing, such as the background, the main shapes or the labels, so it can be hidden, shown or reordered as one. It is a [group](Group.md) with three rules:

- it is written at the **top level** of the drawing, never inside a group, a custom shape or another layer;
- it can hold shapes and groups, but **no layers**;
- without a `width` / `height` it **covers the whole canvas**, so `%` works inside it with nothing extra to write.

A layer belongs to the drawing it is in. Libraries share custom shapes (`name is shape(...):`), not layers.

> Examples assume `canvas(width=400, height=200)`. The SVG shown is the content inside `<svg width="400" height="200">`.

## Syntax

Attributes go in `( )`, which may be empty. Shapes go in an indented block after `:`.

```python
background is layer():
  sky is rect(width=100%, height=50%, fill=lightblue)
```

Equivalent SVG

```svg
<g>
  <rect width="400" height="100" fill="lightblue" />
</g>
```

A layer is written to SVG as a plain `<g>`, the same as a group.

## Attributes

The same as [Group](Group.md#attributes): `x` / `y` (or `left` / `top`), `width`, `height`, and all [common attributes](Common.md). Without `width` / `height`, the size is the canvas size (on a `canvas(infinite)` there is no canvas size, so a layer works like a group without a size). `fill`, `stroke` and `opacity` on a layer apply to the shapes inside that do not set their own.

## Examples

### 1. Background, shapes and labels

Shapes are drawn in text order, so the first layer is at the back and the last one in front.

```python
background is layer():
  sky is rect(width=100%, height=100%, fill=lightblue)
shapes is layer():
  sun is circle(x=80%, y=10%, r=20, fill=gold)
labels is layer(fill=black):
  title is text("Morning", x=10, y=10)
```

`sun` is placed at 80% of 400 = 320 and 10% of 200 = 20, so its center is (340, 40).

```svg
<g>
  <rect width="400" height="200" fill="lightblue" />
</g>
<g>
  <circle cx="340" cy="40" r="20" fill="gold" />
</g>
<g fill="black">
  <text x="10" y="10" dominant-baseline="hanging">Morning</text>
</g>
```

### 2. Hiding a layer

`display=none` hides the layer and everything in it. It is saved in the file and in the exported SVG.

```python
draft is layer(display=none):
  note is rect(x=10, y=10, width=100, height=40, fill=yellow)
```

```svg
<g display="none">
  <rect x="10" y="10" width="100" height="40" fill="yellow" />
</g>
```

### 3. Groups inside a layer

```python
servers is layer():
  web is group(x=20, y=20):
    box is rect(width=100, height=60, fill=lightgreen)
```

```svg
<g>
  <g transform="translate(20,20)">
    <rect width="100" height="60" fill="lightgreen" />
  </g>
</g>
```

### 4. A layer with its own size

A written size and position are kept. `%` inside then refers to that size.

```python
side is layer(x=200, width=200, height=100):
  panel is rect(width=100%, height=100%, fill=lightgray)
```

```svg
<g transform="translate(200,0)">
  <rect width="200" height="100" fill="lightgray" />
</g>
```

## References between layers

A shape can refer to a shape in any layer, in front or behind: `right-of=back.sky`, `from=back.sky`. Unlike a variable in a program, a name does not have to come earlier in the text. The whole drawing is read before anything is placed, and the order only decides what is drawn in front.

The path of a shape includes its layer (`back.sky`). Moving it to another layer or group changes the path, and deleting it removes it: references to the old path then show an error. The Layers view warns before such a move or delete, and lets you go ahead anyway or cancel.

## In the Layers view

- Drag a row onto the top part of another row to put it in front of that row, onto the bottom part to put it behind, or onto the middle of a layer or group to put it inside (in front of its shapes). The text moves with it, as one undo step, and the shape stays where it is on the canvas.
- A layer can only be moved among the top-level rows.
- Right-click a row for the **layer right-click menu**: **Delete layer** (or **Delete** for a shape or group).

## Errors

| Code | Error |
| ---- | ----- |
| `layer is rect(width=10, height=10)` | `layer` is a keyword and cannot be used as a name |
| a `layer` indented inside a group | ZYX124: a layer must be at the top level of the drawing, not inside the group. It is still drawn, as a group |
| a `layer` inside another layer | ZYX124: not inside another layer |
| a `layer` in a custom shape's body (`name is shape():`) | ZYX124: not inside a custom shape. Reported where the custom shape is used |
