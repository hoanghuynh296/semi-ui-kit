import type { MetadataRoute } from "next";
import { appManifest } from "../../../src/appInstall";

export default function manifest(): MetadataRoute.Manifest {
  return appManifest({ name: "Semi regression app", shortName: "Semi", theme: "light", root: "/" });
}
