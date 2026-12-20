/// <reference types="vite/client" />

// Set at build time (`define` in vite.config.ts).
/** The version of @empty-tortilla/css-themes this site was built from. */
declare const __SITE_VERSION__: string;
/** The id of the theme shown to a reader who has not chosen one. */
declare const __DEFAULT_THEME__: string;
/**
 * The base path of the latest site, where `versions.json` is. It is this build's own base
 * (`import.meta.env.BASE_URL`), except in a release's snapshot, which lives under
 * `v/<version>/` of it.
 */
declare const __SITE_ROOT__: string;

declare module 'virtual:catalogue' {
  export interface ElementEntry {
    /** The component's name as its attribute has it: `text-field`. */
    id: string;
    /** How a person reads it: `Text Field`. */
    name: string;
    tag: string;
  }
  export interface ComponentEntry extends ElementEntry {
    /** Sub-elements that live in the same folder, e.g. `accordion-item` under `accordion`. */
    children: ElementEntry[];
  }
  export interface ComponentGroup {
    category: string;
    components: ComponentEntry[];
  }
  export interface ThemeColours {
    bg: string;
    surface: string;
    fg: string;
    muted: string;
    line: string;
    accent: string;
    onAccent: string;
    danger: string;
    warning: string;
    success: string;
    info: string;
  }
  export interface Theme {
    id: string;
    name: string;
    summary: string;
    inspiredBy: string;
    group: string;
    tags: string[];
    fonts: string[];
    fontNote: string;
    swatches: {
      light: ThemeColours;
      dark: ThemeColours;
      radius: string;
      font: string;
      fontHeading: string;
    };
  }
  export const groups: ComponentGroup[];
  export const themes: Theme[];
  /** The version of @empty-tortilla/core the themes are written for. */
  export const coreVersion: string;
  /** The components that have a demo in site/demos. */
  export const demos: string[];
}

declare module 'virtual:component-loaders' {
  const loaders: Record<string, () => Promise<unknown>>;
  export default loaders;
}

declare module 'virtual:preview-icons' {
  /** An Iconify set holding the Lucide icons the demos name. */
  const set: { prefix: string; icons: Record<string, unknown>; aliases: Record<string, unknown> };
  export default set;
}

declare module 'virtual:guides' {
  export interface Guide {
    /** The file's name in docs/guides, without `.md`; the page's `?g=`. */
    id: string;
    title: string;
    /** Its `##` sections, for the page's own contents. */
    sections: { id: string; title: string }[];
    html: string;
  }
  const groups: { group: string; guides: Guide[] }[];
  export default groups;
}
