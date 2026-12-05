/** The drawings in the demo's examples menu. `file` is relative to the repo root. */
export interface Example {
  id: string;
  title: string;
  file: string;
}

/**
 * Only drawings without `import`, so each draws before any library is added (ZoeyNyxx/zyxd#15).
 * An `id` is used in links (`#example=panda`, also from the plugin README): never rename or remove one.
 */
export const EXAMPLES: readonly Example[] = [
  { id: "first", title: "First drawing", file: "examples/01_first_example.zyxd" },
  { id: "shapes", title: "Basic shapes", file: "examples/09_shapes.zyxd" },
  { id: "patterns", title: "Gradients, patterns and shadow", file: "site/examples/patterns.zyxd" },
  { id: "wireframe", title: "App wireframe (groups)", file: "examples/07_app_wireframe.zyxd" },
  { id: "journey", title: "The Hero's Journey", file: "examples/10_heros_journey.zyxd" },
  { id: "panda", title: "Panda", file: "examples/12_teddy.zyxd" },
  { id: "kingfisher", title: "Kingfisher", file: "examples/11_kingfisher.zyxd" },
  { id: "landscape", title: "Landscape", file: "examples/13_basic_landscape.zyxd" },
  { id: "palace", title: "Palace", file: "examples/14_architecture.zyxd" },
  { id: "paths", title: "Every kind of path", file: "examples/18_path_demo.zyxd" },
  { id: "logo", title: "ZoeyNyxx logo", file: "examples/04_zoey_nyxx_logo.zyxd" },
];

/** The example a `#example=<id>` link names, or null. */
export function exampleFromHash(hash: string): Example | null {
  const id = /^#?example=([\w-]+)$/.exec(hash)?.[1];
  return EXAMPLES.find((e) => e.id === id) ?? null;
}
