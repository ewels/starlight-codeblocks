// For `tsc`, which cannot read `.astro` files. Astro's own tools type them for sites.
declare module '*.astro' {
  const Component: (props: Record<string, unknown>) => unknown;
  export default Component;
}

declare module 'virtual:starlight-codeblocks/icon' {
  /** Starlight's `<Icon>`, or `undefined` on a site without Starlight. */
  export const Icon: ((props: Record<string, unknown>) => unknown) | undefined;
}
