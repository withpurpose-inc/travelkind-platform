// Images of placements kept in memory, with the files they are made into, on top
// of the placements of the placement tests.
import { placementImages, type ImageTarget } from "../../src";
import { picture } from "../media/memory";
import { placements } from "./memory";

// Placements with images, and an upload ready to be finished.
type Options = Readonly<{
  storage?: boolean;
  // Runs while an upload is being made into its sizes, which takes time.
  whileRemaking?: () => Promise<void>;
}>;

export function placementsWithImages(options: Options = {}) {
  const base = placements();
  const { media, files } = base;
  const { whileRemaking } = options;
  const render = files.work.images.render.bind(files.work.images);
  files.work.images.render = async (...given) => {
    await whileRemaking?.();
    return render(...given);
  };
  const images = placementImages({
    transaction: base.transaction,
    placements: base.repository,
    organisations: base.organisations,
    media: media.repository,
    audit: base.audit,
    work: options.storage === false ? undefined : files.work,
  });
  // What the browser did: asks for a link, sends the file, and has the ID.
  async function sent(
    actor: Parameters<typeof images.start>[0],
    target: Parameters<typeof images.start>[1],
    file = picture("image/jpeg"),
    type = "image/jpeg",
  ) {
    const started = await images.start(actor, target, {
      contentType: type,
      size: file.length,
      ...SAID,
    });
    if (started.outcome !== "started") throw new Error(`no link: ${JSON.stringify(started)}`);
    // The link's path is the key, as the stub signs it.
    const key = started.url.replace("https://storage.example.test/", "");
    files.put(key, file, type);
    return started.id;
  }
  return { ...base, media, files, images, sent };
}

export const SAID = { altText: "A team at work", permission: true } as const;
export const LOGO: ImageTarget = { kind: "logo" };

// A world with a drafted placement, and the photo places of it.
export async function setUp(options?: Parameters<typeof placementsWithImages>[0]) {
  const world = placementsWithImages(options);
  const placementId = await world.drafted();
  const photo = (slot: 1 | 2 = 1): ImageTarget => ({ kind: "photo", placementId, slot });
  return { ...world, placementId, photo };
}
