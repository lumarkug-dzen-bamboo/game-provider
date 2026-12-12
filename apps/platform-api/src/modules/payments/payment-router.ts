import type { PaymentIntent, PspProvider, PspResult } from './psp';

export interface RouteRule {
  /** Match on any subset; omitted fields match everything. */
  country?: string;
  method?: string;
  currency?: string;
  direction?: PaymentIntent['direction'];
  /** PSP names in cascade order. */
  cascade: string[];
}

export interface RoutingOutcome {
  result: PspResult;
  psp?: string;
  attempts: { psp: string; status: PspResult['status']; reason?: string }[];
}

/**
 * Cascading router: picks the first matching rule, then tries each PSP in
 * order until one accepts. Hard declines stop the cascade (card schemes
 * penalise retrying a hard decline on another acquirer).
 */
export class PaymentRouter {
  private readonly providers = new Map<string, PspProvider>();

  constructor(providers: PspProvider[], private readonly rules: RouteRule[]) {
    for (const p of providers) this.providers.set(p.name, p);
  }

  private match(i: PaymentIntent): RouteRule | undefined {
    return this.rules.find(
      (r) =>
        (!r.country || r.country === i.country) &&
        (!r.method || r.method === i.method) &&
        (!r.currency || r.currency === i.currency) &&
        (!r.direction || r.direction === i.direction),
    );
  }

  async route(intent: PaymentIntent): Promise<RoutingOutcome> {
    const rule = this.match(intent);
    const attempts: RoutingOutcome['attempts'] = [];
    if (!rule) return { result: { status: 'declined', retryable: false, reason: 'no_route' }, attempts };
    let last: PspResult = { status: 'declined', retryable: false, reason: 'no_provider' };
    for (const name of rule.cascade) {
      const psp = this.providers.get(name);
      if (!psp || !psp.supports(intent)) continue;
      let res: PspResult;
      try {
        res = await psp.execute(intent);
      } catch (err) {
        res = { status: 'error', retryable: true, reason: String(err) };
      }
      attempts.push({ psp: name, status: res.status, reason: res.reason });
      if (res.status === 'approved' || res.status === 'pending' || res.status === 'redirect') {
        return { result: res, psp: name, attempts };
      }
      last = res;
      if (!res.retryable) break;
    }
    return { result: last, attempts };
  }
}
