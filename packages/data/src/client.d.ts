/**
 * Type of the virtual module that the Vite plugin (vitePlugin.ts) provides to the apps.
 * Referenced by the code that imports it: /// <reference types="@hyakumeiten-map/data/client" />
 */
declare module 'virtual:dataset' {
  /** URL of the delivery data (JSON, shape of Dataset in types.ts) */
  const url: string
  export default url
  /** URLs of the per-language shop translations (ShopTranslations), keyed by locale ID. Only languages with data */
  export const translationUrls: Record<string, string>
}
