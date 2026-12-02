/** `.zyxd` files are bundled as text (esbuild's text loader, see site/build.mjs). */
declare module "*.zyxd" {
  const text: string;
  export default text;
}

/** CSS imported from code is bundled into app.css by esbuild. */
declare module "*.css";
