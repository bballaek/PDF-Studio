# Website root tokens and installed packages

> Generated from `app/globals.css`, `app/layout.tsx`, `package.json`, and the current Playwright configuration. Package versions in the tables are the currently installed versions reported by pnpm.

## Root design tokens

The following blocks contain the complete CSS custom-property definitions used by the website's base tokens, dark-mode overrides, Tailwind v4 theme aliases, and reduced-motion preference.

### Light theme (`:root`)

```css
:root {
  color-scheme: light;

  /* Font Families */
  --font-thai: var(--font-anuphan), var(--font-inter), sans-serif;
  --font-english: var(--font-inter), var(--font-anuphan), sans-serif;
  --font-sans: var(--font-inter), var(--font-anuphan), sans-serif;
  --font-code: var(--font-geist-mono), monospace;

  /* Caption */
  --type-caption-size: 0.75rem;
  --type-caption-line-height: 1.6;
  --type-caption-weight: 500;
  --type-caption-tracking: 0;

  /* UI */
  --type-ui-size: 0.875rem;
  --type-ui-line-height: 1.6;
  --type-ui-weight: 400;
  --type-ui-tracking: 0;

  /* Body */
  --type-body-size: 1rem;
  --type-body-line-height: 1.75;
  --type-body-weight: 400;
  --type-body-tracking: 0;

  /* Body Large */
  --type-body-large-size: 1.125rem;
  --type-body-large-line-height: 1.75;
  --type-body-large-weight: 400;
  --type-body-large-tracking: 0;

  /* Heading 6 */
  --type-heading-6-size: 1.125rem;
  --type-heading-6-line-height: 1.5;
  --type-heading-6-weight: 500;
  --type-heading-6-tracking: 0;

  /* Heading 5 */
  --type-heading-5-size: clamp(1.125rem, 1.9vw, 1.25rem);
  --type-heading-5-line-height: 1.5;
  --type-heading-5-weight: 500;
  --type-heading-5-tracking: 0;

  /* Heading 4 */
  --type-heading-4-size: clamp(1.25rem, 2.3vw, 1.5rem);
  --type-heading-4-line-height: 1.45;
  --type-heading-4-weight: 550;
  --type-heading-4-tracking: 0;

  /* Heading 3 */
  --type-heading-3-size: clamp(1.5rem, 2.8vw, 1.875rem);
  --type-heading-3-line-height: 1.4;
  --type-heading-3-weight: 550;
  --type-heading-3-tracking: 0;

  /* Heading 2 */
  --type-heading-2-size: clamp(1.75rem, 3.4vw, 2.25rem);
  --type-heading-2-line-height: 1.35;
  --type-heading-2-weight: 600;
  --type-heading-2-tracking: 0;

  /* Heading 1 */
  --type-heading-1-size: clamp(2rem, 4.5vw, 3rem);
  --type-heading-1-line-height: 1.3;
  --type-heading-1-weight: 600;
  --type-heading-1-tracking: 0;

  /* Reading */
  --type-body-measure: 68ch;

  /* Colors — Light */
  --color-canvas: #ffffff;
  --color-surface: #ffffff;
  --color-surface-muted: #fcfcfc;
  --color-text: #202020;
  --color-text-muted: #6f6f6f;
  --color-text-paragraph: #424242;
  --color-border: #e8e8e8;
  --color-border-strong: #8d8d8d;
  --color-accent: #009ff5;
  --color-primary: #009ff5;
  --color-primary-foreground: #ffffff;
  --color-secondary: #f6f6f6;
  --color-secondary-foreground: #202020;
  --color-input: #e8e8e8;
  --color-ring: #009ff5;
  --color-card: #ffffff;
  --color-card-foreground: #202020;
  --color-popover: #ffffff;
  --color-popover-foreground: #202020;
  --color-danger: #e40014;
  --color-success: #16a34a;
  --color-warning: #d97706;
  --color-selection-background: #ccecff;
  --color-selection-text: #202020;

  /* shadcn tokens consumed by fumadocs-ui/css/shadcn.css */
  --background: var(--color-canvas);
  --foreground: var(--color-text);
  --card: var(--color-card);
  --card-foreground: var(--color-card-foreground);
  --popover: var(--color-popover);
  --popover-foreground: var(--color-popover-foreground);
  --primary: var(--color-primary);
  --primary-foreground: var(--color-primary-foreground);
  --secondary: var(--color-secondary);
  --secondary-foreground: var(--color-secondary-foreground);
  --muted: var(--color-secondary);
  --muted-foreground: var(--color-text-muted);
  --accent: color-mix(in srgb, var(--color-primary) 10%, transparent);
  --accent-foreground: var(--color-text);
  --destructive: var(--color-danger);
  --destructive-foreground: #ffffff;
  --border: var(--color-border);
  --input: var(--color-input);
  --ring: var(--color-ring);

  /* Gray Scale */
  --color-gray-background: #fcfcfc;
  --color-gray-100: #fcfcfc;
  --color-gray-200: #f6f6f6;
  --color-gray-300: #f0f0f0;
  --color-gray-400: #e8e8e8;
  --color-gray-500: #e0e0e0;
  --color-gray-600: #d9d9d9;
  --color-gray-700: #cecece;
  --color-gray-800: #bbbbbb;
  --color-gray-900: #8d8d8d;
  --color-gray-1000: #838383;
  --color-gray-1100: #6f6f6f;
  --color-gray-1200: #202020;

  /* Scrollbar */
  --scrollbar-width: 6px;
  --scrollbar-radius: 9999px;
  --scrollbar-track: transparent;
  --scrollbar-thumb: #a3a3a3;
  --scrollbar-thumb-hover: #858585;
  --scrollbar-thumb-active: #6f6f6f;

  /* Radius */
  --radius-xs: 0.25rem;
  --radius-sm: 0.375rem;
  --radius-md: 0.5rem;
  --radius-lg: 0.75rem;
  --radius-xl: 1rem;
  --radius-2xl: 1.5rem;
  --radius-full: 9999px;

  /* Spacing */
  --spacing-1: 0.25rem;
  --spacing-2: 0.5rem;
  --spacing-3: 0.75rem;
  --spacing-4: 1rem;
  --spacing-5: 1.25rem;
  --spacing-6: 1.5rem;
  --spacing-8: 2rem;
  --spacing-10: 2.5rem;
  --spacing-12: 3rem;
  --spacing-16: 4rem;

  /* Shadows */
  --shadow-xs: 0 1px 2px rgb(0 0 0 / 0.04);
  --shadow-sm: 0 1px 3px rgb(0 0 0 / 0.06);
  --shadow-md: 0 4px 12px rgb(0 0 0 / 0.08);
  --shadow-lg: 0 8px 24px rgb(0 0 0 / 0.1);

  /* Motion */
  --duration-fast: 150ms;
  --duration-normal: 250ms;
  --duration-slow: 400ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
}
```

### Dark theme overrides (`.dark`)

```css
.dark {
  color-scheme: dark;

  --color-canvas: #0b0b0b;
  --color-surface: #111111;
  --color-surface-muted: #191919;
  --color-text: #eeeeee;
  --color-text-muted: #b5b5b5;
  --color-text-paragraph: #dbdbdb;
  --color-border: #313131;
  --color-border-strong: #7b7b7b;
  --color-accent: #64bfff;
  --color-primary: #64bfff;
  --color-primary-foreground: #0b0b0b;
  --color-secondary: #252525;
  --color-secondary-foreground: #eeeeee;
  --color-input: #313131;
  --color-ring: #64bfff;
  --color-card: #111111;
  --color-card-foreground: #eeeeee;
  --color-popover: #191919;
  --color-popover-foreground: #eeeeee;
  --color-danger: #ff6568;
  --color-success: #4ade80;
  --color-warning: #fbbf24;
  --color-selection-background: #164b69;
  --color-selection-text: #eeeeee;

  --background: var(--color-canvas);
  --foreground: var(--color-text);
  --card: var(--color-card);
  --card-foreground: var(--color-card-foreground);
  --popover: var(--color-popover);
  --popover-foreground: var(--color-popover-foreground);
  --primary: var(--color-primary);
  --primary-foreground: var(--color-primary-foreground);
  --secondary: var(--color-secondary);
  --secondary-foreground: var(--color-secondary-foreground);
  --muted: var(--color-secondary);
  --muted-foreground: var(--color-text-muted);
  --accent: color-mix(in srgb, var(--color-primary) 10%, transparent);
  --accent-foreground: var(--color-text);
  --destructive: var(--color-danger);
  --destructive-foreground: #0b0b0b;
  --border: var(--color-border);
  --input: var(--color-input);
  --ring: var(--color-ring);

  /* Gray Scale */
  --color-gray-background: #101010;
  --color-gray-100: #111111;
  --color-gray-200: #191919;
  --color-gray-300: #222222;
  --color-gray-400: #252525;
  --color-gray-500: #313131;
  --color-gray-600: #3a3a3a;
  --color-gray-700: #484848;
  --color-gray-800: #606060;
  --color-gray-900: #6e6e6e;
  --color-gray-1000: #7b7b7b;
  --color-gray-1100: #b5b5b5;
  --color-gray-1200: #eeeeee;

  /* Scrollbar — Dark */
  --scrollbar-track: transparent;
  --scrollbar-thumb: #606060;
  --scrollbar-thumb-hover: #7b7b7b;
  --scrollbar-thumb-active: #999999;

  /* Shadows — Dark */
  --shadow-xs: 0 1px 2px rgb(0 0 0 / 0.15);
  --shadow-sm: 0 1px 3px rgb(0 0 0 / 0.2);
  --shadow-md: 0 4px 12px rgb(0 0 0 / 0.25);
  --shadow-lg: 0 8px 24px rgb(0 0 0 / 0.3);
}
```

### Tailwind v4 aliases (`@theme inline`)

```css
@theme inline {
  --font-sans: var(--font-inter), var(--font-anuphan), sans-serif;
  --font-mono: var(--font-geist-mono), monospace;
  --color-gray-background: var(--color-gray-background);
  --color-gray-100: var(--color-gray-100);
  --color-gray-200: var(--color-gray-200);
  --color-gray-300: var(--color-gray-300);
  --color-gray-400: var(--color-gray-400);
  --color-gray-1000: var(--color-gray-1000);
  --color-gray-1100: var(--color-gray-1100);
  --color-gray-1200: var(--color-gray-1200);
  --color-preview-bg: var(--color-surface);
  --color-preview-border: var(--color-border);
  --shadow-custom: 0 0 0 1px rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.06), 0 2px 4px 0 rgb(0 0 0 / 0.04);
  --radius-xs: var(--radius-xs);
  --radius-sm: var(--radius-sm);
  --radius-md: var(--radius-md);
  --radius-lg: var(--radius-lg);
  --radius-xl: var(--radius-xl);
  --radius-2xl: var(--radius-2xl);
  --radius-full: var(--radius-full);
}
```

### Reduced motion override

```css
@media (prefers-reduced-motion: reduce) {
  :root {
    --duration-fast: 0ms;
    --duration-normal: 0ms;
    --duration-slow: 0ms;
  }
}
```

### Font setup

The root layout loads Inter for English, Anuphan for Thai, and Geist Mono for code through `next/font/google`. Their generated variables are referenced by `--font-english`, `--font-thai`, `--font-sans`, and `--font-code` in the root tokens above.

## Installed runtime dependencies

| Package | Installed version |
| --- | --- |
| `@base-ui/react` | `1.9.0` |
| `@mdx-js/react` | `3.1.1` |
| `@number-flow/react` | `0.6.2` |
| `@orama/orama` | `3.1.18` |
| `@sentry/nextjs` | `11.9.0` |
| `@web-kits/audio` | `0.2.0` |
| `cmdk` | `1.1.1` |
| `cuelume` | `0.2.8` |
| `fumadocs-core` | `16.17.8` |
| `fumadocs-mdx` | `15.4.10` |
| `fumadocs-ui` | `16.17.8` |
| `gsap` | `3.15.0` |
| `loading-dev` | `0.3.6` |
| `lucide-react` | `1.62.0` |
| `motion` | `14.7.1` |
| `next` | `16.4.3` |
| `nuqs` | `2.10.2` |
| `react` | `19.3.0` |
| `react-dom` | `19.3.0` |
| `react-icons` | `5.7.0` |
| `sonner` | `2.0.8` |
| `torph` | `0.1.3` |
| `vaul` | `1.1.2` |

## Installed development dependencies

| Package | Installed version |
| --- | --- |
| `@axe-core/playwright` | `4.14.0` |
| `@playwright/test` | `1.64.1` |
| `@tailwindcss/turbopack` | `4.3.3` |
| `@types/mdx` | `2.0.14` |
| `@types/node` | `22.20.5` |
| `@types/react` | `19.3.0` |
| `@types/react-dom` | `19.3.0` |
| `@vitejs/plugin-react` | `6.1.2` |
| `agentation` | `3.1.2` |
| `eslint` | `9.39.5` |
| `eslint-config-next` | `16.4.3` |
| `jsdom` | `30.1.3` |
| `tailwindcss` | `4.3.3` |
| `typescript` | `5.9.3` |
| `vitest` | `5.0.5` |

## Project setup commands

These additional setup commands were used for project tooling. Playwright is configured to use Chromium.

- `npx skills add emilkowalski/skills`
- `npx skills add jakubkrehel/skills`
- `npx @sentry/wizard@latest -i nextjs`
- `pnpm create playwright`
- `pnpm dlx @fumadocs/cli init`
