import { Injectable, Module } from '@nestjs/common';

export type KycLevel = 'basic' | 'full';
export interface KycSession { applicantId: string; url: string }

/** Port for KYC vendors (Sumsub, Onfido, Veriff). Sanctions/PEP: ComplyAdvantage or the vendor's own. */
export abstract class KycProvider {
  abstract readonly name: string;
  abstract startVerification(playerId: string, level: KycLevel): Promise<KycSession>;
  /** Verifies the vendor webhook signature and returns the normalised result. */
  abstract parseWebhook(headers: Record<string, string>, body: string): Promise<{ playerId: string; status: 'approved' | 'rejected' | 'pending' }>;
}

@Injectable()
export class SandboxKycProvider extends KycProvider {
  readonly name = 'sandbox';
  async startVerification(playerId: string): Promise<KycSession> {
    return { applicantId: `sbx_${playerId}`, url: `https://kyc.sandbox.local/${playerId}` };
  }
  async parseWebhook(_h: Record<string, string>, body: string) {
    return JSON.parse(body);
  }
}

@Module({ providers: [{ provide: KycProvider, useClass: SandboxKycProvider }], exports: [KycProvider] })
export class KycModule {}
