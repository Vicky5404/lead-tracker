interface ViteTypeOptions {
  // Without this, import.meta.env accepts any name, so a typo such as
  // VITE_API_ULR would compile and quietly read undefined.
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  // Optional because Vite leaves it undefined when client/.env is missing.
  readonly VITE_API_URL?: string;
}
