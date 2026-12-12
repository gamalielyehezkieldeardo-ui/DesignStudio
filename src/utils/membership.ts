import { MembershipState, MembershipTier, TemplateDefinition } from '../types/studio';

export const MONTHLY_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

const TIER_RANK: Record<MembershipTier, number> = {
  starter: 0,
  intermediate: 1,
  pro: 2,
};

export const STARTER_TEMPLATE_IDS = new Set<string>([
  'tpl-social-product',
  'tpl-doc-brief',
  'tpl-whiteboard-sprint',
]);

export function hasTierAccess(current: MembershipTier, required: MembershipTier): boolean {
  return TIER_RANK[current] >= TIER_RANK[required];
}

export function getRequiredTierForTemplate(tpl: TemplateDefinition): MembershipTier {
  if (tpl.projectType === 'video') return 'pro';
  if (STARTER_TEMPLATE_IDS.has(tpl.id)) return 'starter';
  return 'intermediate';
}

export function getMembershipExpiry(m: MembershipState): number | null {
  if (m.tier === 'starter') return null;
  if (typeof m.expiresAt === 'number' && m.expiresAt > 0) return m.expiresAt;
  if (typeof m.activatedAt === 'number' && m.activatedAt > 0) {
    return m.activatedAt + MONTHLY_DURATION_MS;
  }
  return null;
}

export function isMembershipExpired(m: MembershipState, now = Date.now()): boolean {
  if (m.tier === 'starter') return false;
  const expiry = getMembershipExpiry(m);
  return expiry !== null && now > expiry;
}

export function normalizeMembership(raw?: Partial<MembershipState> | null): MembershipState {
  const base: MembershipState = {
    tier: raw?.tier === 'intermediate' || raw?.tier === 'pro' ? raw.tier : 'starter',
    pendingTier:
      raw?.pendingTier === 'intermediate' || raw?.pendingTier === 'pro' ? raw.pendingTier : null,
    paymentSubmittedAt: typeof raw?.paymentSubmittedAt === 'number' ? raw.paymentSubmittedAt : null,
    activatedAt: typeof raw?.activatedAt === 'number' ? raw.activatedAt : null,
    expiresAt: typeof raw?.expiresAt === 'number' ? raw.expiresAt : null,
  };

  if (base.tier !== 'starter' && base.activatedAt && !base.expiresAt) {
    base.expiresAt = base.activatedAt + MONTHLY_DURATION_MS;
  }

  if (isMembershipExpired(base)) {
    return {
      ...base,
      tier: 'starter',
      expiresAt: null,
    };
  }

  return base;
}

export function getRemainingDays(m: MembershipState, now = Date.now()): number | null {
  const expiry = getMembershipExpiry(m);
  if (!expiry || m.tier === 'starter') return null;
  return Math.max(0, Math.ceil((expiry - now) / (24 * 60 * 60 * 1000)));
}

export function formatShortDate(ts: number | null | undefined): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}
