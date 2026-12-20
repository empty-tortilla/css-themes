// The icons the site shows, bundled: one module per icon, so the page carries only these and
// never fetches an icon from anywhere. Lucide is ISC; Iconify's "logos" set is CC0.
import { registerIcons } from '@empty-tortilla/core/icons';
import copy from '@iconify-icons/lucide/copy';
import externalLink from '@iconify-icons/lucide/external-link';
import chevronLeft from '@iconify-icons/lucide/chevron-left';
import chevronRight from '@iconify-icons/lucide/chevron-right';
import javascript from '@iconify-icons/logos/javascript';
import react from '@iconify-icons/logos/react';
import vue from '@iconify-icons/logos/vue';
import angular from '@iconify-icons/logos/angular-icon';
import svelte from '@iconify-icons/logos/svelte-icon';
import solid from '@iconify-icons/logos/solidjs-icon';

registerIcons({
  'lucide:copy': copy,
  'lucide:external-link': externalLink,
  'lucide:chevron-left': chevronLeft,
  'lucide:chevron-right': chevronRight,
  'logos:javascript': javascript,
  'logos:react': react,
  'logos:vue': vue,
  'logos:angular-icon': angular,
  'logos:svelte-icon': svelte,
  'logos:solidjs-icon': solid,
});
