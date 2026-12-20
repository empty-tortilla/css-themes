// The few helpers the app's views share.

/** A component's element: its props and methods are the library's, not the DOM's. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Component = HTMLElement & Record<string, any>;

export const $ = (selector: string, scope: ParentNode = document) =>
  scope.querySelector<Component>(selector)!;
export const $$ = (selector: string, scope: ParentNode = document) => [
  ...scope.querySelectorAll<Component>(selector),
];

/** Resolves once the element's module is in and it has rendered: its methods can be called. */
export async function ready(element: Component): Promise<Component> {
  await customElements.whenDefined(element.localName);
  await element.componentOnReady?.();
  return element;
}

/** Sets properties (rows, options: what an attribute cannot hold) once the tag is defined. */
export function give(element: Component, props: Record<string, unknown>) {
  void customElements.whenDefined(element.localName).then(() => Object.assign(element, props));
}

export const esc = (text: unknown) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  );

/** Goes to a view: the hash is the app's whole router. */
export const go = (view: string) => {
  location.hash = view;
};

export interface Toast {
  heading: string;
  description?: string;
  variant?: 'info' | 'success' | 'warning' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}
const toasts = new Set<string>();
/** A toast in the corner. The provider makes each one, an `<empty-tortilla-toast>`, from what
 *  `add()` is given: the library says not to write one by hand. */
export function toast(options: Toast) {
  void ready($('#app-toasts')).then(async (provider) => toasts.add(await provider.add(options)));
}
/** Takes the toasts down: they stand in the corner where what opens next keeps its buttons. */
export function hush() {
  for (const id of toasts) void $('#app-toasts').dismiss(id);
  toasts.clear();
}

/** Opens a dialog, a sheet or the palette over the page, with no toast left over it. */
export async function openOver(overlay: Component) {
  hush();
  await (await ready(overlay)).show();
}

/** Every `relative-time[data-ago]` is that many seconds before now, whenever the page opens. */
export function stamp(scope: ParentNode) {
  for (const time of $$('empty-tortilla-relative-time[data-ago]', scope)) {
    time.setAttribute(
      'datetime',
      new Date(Date.now() - Number(time.dataset.ago) * 1000).toISOString(),
    );
  }
}
