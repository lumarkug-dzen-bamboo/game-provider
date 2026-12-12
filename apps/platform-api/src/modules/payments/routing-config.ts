import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RouteRule } from './payment-router';

/** Loads cascade rules from config/payments/routing.json. */
export function loadRoutingRules(configDir = process.env.CONFIG_DIR ?? join(__dirname, '../../../../../config')): RouteRule[] {
  const raw = JSON.parse(readFileSync(join(configDir, 'payments/routing.json'), 'utf8')) as { rules: RouteRule[] };
  return raw.rules;
}
