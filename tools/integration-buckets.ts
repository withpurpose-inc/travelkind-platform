// Makes the tests' buckets, once before any of them. A new file store has none,
// and any test that runs a worker sweeps them for images nothing uses.
import { prepareBuckets } from "../packages/infra/src/adapters/storage/r2/buckets";
import { LOCAL_STORAGE } from "./local-storage";

export default function makeBuckets() {
  return prepareBuckets(LOCAL_STORAGE);
}
