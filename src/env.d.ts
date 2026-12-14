/// <reference types="vite/client" />
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_SITE_NAME?: string;
  readonly VITE_SITE_PURPOSE?: string;
  readonly VITE_COVERS?: string;
  readonly VITE_ISBN_LOOKUP?: string;
}
