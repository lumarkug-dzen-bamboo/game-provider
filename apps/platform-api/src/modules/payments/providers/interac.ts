import { PendingProvider } from './stub';

/**
 * Interac e-Transfer / Interac Online processors for Canada. Deposit and
 * withdrawal. Integration: hosted redirect + signed webhook, payouts to the
 * player's verified bank (closed loop). Credentials come after KYB approval.
 */
export class GigadatProvider extends PendingProvider {
  readonly name = 'gigadat';
  protected readonly methods = ['interac'];
  protected readonly currencies = ['CAD'];
  protected readonly countries = ['CA'];
}

export class VoPayProvider extends PendingProvider {
  readonly name = 'vopay';
  protected readonly methods = ['interac'];
  protected readonly currencies = ['CAD'];
  protected readonly countries = ['CA'];
}
