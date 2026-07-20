/**
 * nexdev_dealerships - UI localization.
 *
 * The Lua side ships the `ui` subtree of locales/<Config.Locale>.json with the
 * `setLocales` NUI message (see shared/locale.lua). This module stores that
 * tree and exposes a tiny `t(key, ...args)` accessor used by every component.
 *
 * Fallback chain: active locale -> embedded English defaults (imported straight
 * from locales/en.json so they can never drift) -> the key string itself.
 * `%s` / `%d` placeholders are substituted in order from the extra args;
 * `%%` renders a literal percent sign. Dependency-free by design.
 */
import enJson from '../../locales/en.json';

export type LocaleTree = { [key: string]: string | LocaleTree };

const EN_UI: LocaleTree = (enJson as unknown as { ui: LocaleTree }).ui || {};

let active: LocaleTree = {};

/** Replace the active locale tree (called when the NUI receives setLocales). */
export function setActiveLocale(tree: unknown): void {
  active = tree && typeof tree === 'object' && !Array.isArray(tree)
    ? (tree as LocaleTree)
    : {};
}

function lookup(tree: LocaleTree, path: string[]): string | undefined {
  let node: string | LocaleTree | undefined = tree;
  for (const part of path) {
    if (!node || typeof node !== 'object') return undefined;
    node = (node as LocaleTree)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/**
 * t('finance.pay_next')      -> "Pay Next"
 * t('sell.sell_for', 12000)  -> "Sell for $12000"
 * Keys are relative to the `ui` subtree of the locale JSON.
 */
export function t(key: string, ...args: Array<string | number>): string {
  const path = key.split('.');
  let value = lookup(active, path) ?? lookup(EN_UI, path) ?? key;
  if (args.length > 0) {
    let i = 0;
    value = value.replace(/%[sd]/g, (m) => (i < args.length ? String(args[i++]) : m));
  }
  return value.replace(/%%/g, '%');
}
