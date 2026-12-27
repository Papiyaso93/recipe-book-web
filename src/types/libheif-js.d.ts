// libheif-js ne fournit pas de types pour sa variante "wasm-bundle" — l'API réellement
// utilisée (HeifDecoder) est typée localement dans src/lib/recipeImport.ts.
declare module "libheif-js/wasm-bundle" {
  const mod: unknown;
  export default mod;
}
