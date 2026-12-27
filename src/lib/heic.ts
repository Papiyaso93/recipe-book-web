const HEIC_TYPES = ["image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"];
// Marques ISOBMFF ("ftyp") des variantes HEIC/HEIF — utilisées quand Safari ne donne ni le bon
// type MIME ni une extension .heic (ex: photo issue du picker natif avec un nom générique).
const HEIC_FTYP_BRANDS = new Set(["heic", "heix", "heim", "heis", "hevc", "hevm", "hevs", "hevx", "mif1", "msf1"]);

async function sniffIsHeic(file: File): Promise<boolean> {
  try {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (header.length < 12 || String.fromCharCode(...header.slice(4, 8)) !== "ftyp") return false;
    return HEIC_FTYP_BRANDS.has(String.fromCharCode(...header.slice(8, 12)).toLowerCase());
  } catch {
    return false;
  }
}

export async function isHeic(file: File): Promise<boolean> {
  if (HEIC_TYPES.includes(file.type.toLowerCase()) || /\.hei[cf]$/i.test(file.name)) return true;
  return sniffIsHeic(file);
}

interface HeifImage {
  get_width(): number;
  get_height(): number;
  display(imageData: ImageData, callback: (result: ImageData | null) => void): void;
}

interface HeifDecoderModule {
  HeifDecoder: new () => { decode(buffer: Uint8Array): HeifImage[] };
}

// Le décodage HEIC natif (via <img> ou createImageBitmap) n'est pas fiable selon la version
// de WebKit, et heic2any embarque une vieille version de libheif qui ne supporte pas tous les
// profils HEIC récents ("ERR_LIBHEIF format not supported" constaté sur une photo iPhone réelle).
// libheif-js est activement maintenu et décode en JS/WASM, indépendamment du navigateur.
// Import dynamique : le bundle wasm ne doit pas alourdir le chargement initial de l'app.
export async function decodeHeicToCanvas(file: File): Promise<HTMLCanvasElement> {
  const mod = await import("libheif-js/wasm-bundle");
  const libheif = (await mod.default) as unknown as HeifDecoderModule;
  const decoder = new libheif.HeifDecoder();
  const images = decoder.decode(new Uint8Array(await file.arrayBuffer()));
  const image = images[0];
  if (!image) throw new Error("Aucune image trouvée dans le fichier HEIC");

  const width = image.get_width();
  const height = image.get_height();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  const imageData = ctx.createImageData(width, height);

  await new Promise<void>((resolve, reject) => {
    image.display(imageData, (result) => {
      if (!result) {
        reject(new Error("Échec du décodage HEIF"));
        return;
      }
      resolve();
    });
  });

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

// Convertit un fichier HEIC en JPEG affichable (par <img>) et stockable tel quel — sinon
// aucun navigateur ne peut l'afficher (ni dans l'aperçu de recadrage, ni une fois uploadé).
// Rend le fichier inchangé s'il n'est pas HEIC.
export async function ensureDisplayableImageFile(file: File): Promise<File> {
  if (!(await isHeic(file))) return file;

  const canvas = await decodeHeicToCanvas(file);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/jpeg", 0.9);
  });
  const newName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], newName, { type: "image/jpeg" });
}
