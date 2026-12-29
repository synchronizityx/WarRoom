/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OFFLINE_ONLY?: string;
  readonly VITE_NEW_BUILD?: string;
  readonly VITE_BUILD_SHA?: string;
  readonly VITE_MP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
