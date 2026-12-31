interface ViteTypeOptions {
  // Without this, import.meta.env accepts any name, so a typo such as
  // VITE_API_ULR would compile and quietly read undefined.
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  // Optional: set only when the API is on another address (see .env.example).
  readonly VITE_API_URL?: string;
}
