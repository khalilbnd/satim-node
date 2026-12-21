/**
 * Documentation navigation: the single source of truth for the sidebar order,
 * breadcrumbs and previous/next links. Every entry must match a file in
 * src/content/docs (checked at build time in src/pages/[...slug].astro).
 */
export interface NavGroup {
  label: string;
  items: string[];
}

export const NAV: NavGroup[] = [
  {
    label: 'Getting started',
    items: [
      'getting-started/introduction',
      'getting-started/installation',
      'getting-started/quick-start',
    ],
  },
  {
    label: 'Core concepts',
    items: ['concepts/architecture', 'concepts/payment-lifecycle', 'concepts/amounts-and-currency'],
  },
  {
    label: 'Configuration',
    items: [
      'configuration/client-options',
      'configuration/environments',
      'configuration/environment-variables',
      'configuration/timeouts-and-retries',
      'configuration/logging',
    ],
  },
  {
    label: 'Guides',
    items: [
      'guides/accept-a-payment',
      'guides/verify-payments',
      'guides/two-phase-payments',
      'guides/refunds-and-reversals',
      'guides/error-handling',
      'guides/localization',
      'guides/testing',
    ],
  },
  {
    label: 'Advanced',
    items: ['advanced/idempotency', 'advanced/security', 'advanced/production-checklist'],
  },
  {
    label: 'API reference',
    items: [
      'api/overview',
      'api/satim',
      'api/types',
      'api/enums',
      'api/errors',
      'api/utilities',
      'api/action-codes',
    ],
  },
  {
    label: 'Examples',
    items: ['examples/express', 'examples/nestjs', 'examples/recipes'],
  },
  {
    label: 'Troubleshooting',
    items: ['troubleshooting/common-errors', 'troubleshooting/faq'],
  },
  {
    label: 'Migration',
    items: ['migration/version-history', 'migration/v1-1-to-v1-2', 'migration/compatibility'],
  },
  {
    label: 'Resources',
    items: ['resources/links', 'resources/policies', 'resources/privacy'],
  },
];

export const NAV_ORDER: string[] = NAV.flatMap((g) => g.items);

export function groupOf(id: string): NavGroup | undefined {
  return NAV.find((g) => g.items.includes(id));
}

export function hrefOf(id: string): string {
  return `/${id}/`;
}
