// The component categories as both pages show them: an icon and a line on what each covers.
// "What's in the box" (main.ts) and the components page's catalogue (showcase.ts) share it.

export const CATEGORY_INFO: Record<string, { about: string; icon: string }> = {
  Display: {
    about: 'Content and data to read: media, lists, tables, time and status.',
    icon: '<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z" /><circle class="ring" cx="8" cy="8" r="2.25" />',
  },
  Form: {
    about: 'Every control that collects input, and the form, field and fieldset around them.',
    icon: '<rect x="1.75" y="4.25" width="12.5" height="7.5" rx="1.5" /><path d="M5 6.5v3" />',
  },
  Interactive: {
    about: 'Things to press and move: buttons, tabs, toggles, toolbars and reordering.',
    icon: '<path d="M4 2.5l8.5 4.6-3.7 1.3-1.5 3.8z" />',
  },
  Navigation: {
    about: 'Ways around a page or an app: menus, sidebars, steppers and contents.',
    icon: '<path d="M8 1.5v13M3.5 3h8l2 2-2 2h-8zM12.5 8.5h-8l-2 2 2 2h8z" />',
  },
  Overlay: {
    about: 'Layers above the page: dialogs, sheets, menus, popovers and tours.',
    icon: '<path d="M2.5 5.5h8v8h-8zM5.5 5.5v-3h8v8h-3" />',
  },
  Feedback: {
    about: 'What happened, or is happening: alerts, toasts, progress and loading.',
    icon: '<path d="M2.5 3h11v7.5H7l-3 2.5v-2.5H2.5z" />',
  },
  Layout: {
    about: 'Placing and sizing regions: masonry, aspect ratio, bleed, affix and resizable panels.',
    icon: '<path d="M2.5 2.5h11v11h-11zM2.5 7h11M7 7v6.5" />',
  },
};

/** A category's icon tile: the same tile the feature cards wear, hidden from assistive tech. */
export function categoryIcon(category: string): HTMLSpanElement {
  const icon = document.createElement('span');
  icon.className = 'feature-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16">${
    CATEGORY_INFO[category]?.icon ?? ''
  }</svg>`;
  return icon;
}
