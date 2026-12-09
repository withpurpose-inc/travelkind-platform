// Images of placements kept in memory, with the files they are made into, on top
// of the placements of the placement tests.
import {
  placementImages,
  type ImageTarget,
  type Media,
  type MediaDraft,
  type MediaRepository,
} from "../../src";
import { mediaWork, picture } from "../media/memory";
import { placements } from "./memory";

function memoryMedia() {
  const records = new Map<string, Media>();
  const repository: MediaRepository = {
    async add(_, draft: MediaDraft) {
      const taken = [...records.values()].some(
        (one) =>
          one.organisationId === draft.organisationId &&
          one.kind === draft.kind &&
          (draft.kind === "logo" ||
            (one.kind === "photo" &&
              one.placementId === draft.placementId &&
              one.slot === draft.slot)),
      );
      if (taken) throw new Error("the place is taken");
      const added = { ...draft, createdAt: new Date(0) } as Media;
      records.set(added.id, added);
      return added;
    },
    async find(_, organisationId, id) {
      const found = records.get(id);
      return found?.organisationId === organisationId ? found : undefined;
    },
    async logoOf(_, organisationId) {
      return [...records.values()].find(
        (one) => one.kind === "logo" && one.organisationId === organisationId,
      ) as (Media & { kind: "logo" }) | undefined;
    },
    async photosOf(_, placementId) {
      return [...records.values()]
        .filter((one) => one.kind === "photo" && one.placementId === placementId)
        .sort((a, b) => (a.kind === "photo" && b.kind === "photo" ? a.slot - b.slot : 0)) as Array<
        Media & { kind: "photo" }
      >;
    },
    async describe(_, id, altText) {
      const found = records.get(id);
      if (found) records.set(id, { ...found, altText });
    },
    async remove(_, id) {
      records.delete(id);
    },
  };
  return { records, repository };
}

// Placements with images, and an upload ready to be finished.
type Options = Readonly<{
  storage?: boolean;
  // Runs while an upload is being made into its sizes, which takes time.
  whileRemaking?: () => Promise<void>;
}>;

export function placementsWithImages(options: Options = {}) {
  const base = placements();
  const media = memoryMedia();
  let count = 0;
  // Each upload has an ID of its own, which is a record ID.
  const ids = () => `0b0e6f0c-5d3a-4a64-9a39-${String(++count).padStart(12, "0")}`;
  const files = mediaWork(ids);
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
