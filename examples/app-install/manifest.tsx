import { appManifest } from "@semi/ui";
// import brand from "@acme/brand/dist/brand.json";  // the brand kit's file: its name is the default `name`

// app/manifest.ts: Next serves it as /manifest.webmanifest and links it from every page. In your app write
//   export default function manifest() { return manifestOf(); }
// `root` is the scope and the start URL: the whole app, with its base path, so every route stays inside it.
function manifestOf() {
  return appManifest({
    // brand,
    name: "Acme Manager",
    shortName: "Acme",
    theme: "dark", // the product's default theme: its splash colour and the bar before the page loads
    root: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`,
    // icons: PNG files in public/ (defaults: icon-192.png, icon-512.png, icon-maskable-512.png), from the brand's mark
  });
}

// The preview shows what the manifest holds.
export default function ManifestExample() {
  return <pre className="text-ui text-body overflow-x-auto">{JSON.stringify(manifestOf(), null, 2)}</pre>;
}
