/** `.zyxd` files are bundled as text (esbuild's text loader, see site/build.mjs). */
declare module "*.zyxd" {
  const text: string;
  export default text;
}
