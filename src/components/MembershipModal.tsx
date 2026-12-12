import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { MembershipState, MembershipTier } from '../types/studio';
import {
  formatShortDate,
  getMembershipExpiry,
  getRemainingDays,
  MONTHLY_DURATION_MS,
} from '../utils/membership';

interface MembershipModalProps {
  open: boolean;
  membership: MembershipState;
  featureNotice?: string | null;
  suggestedTier?: Exclude<MembershipTier, 'starter'> | null;
  onClose: () => void;
  onUpdateMembership: (next: MembershipState) => void;
}

type ModalStep = 'select' | 'payment' | 'whatsapp' | 'activated';
type PaidTier = Exclude<MembershipTier, 'starter'>;

interface PlanDefinition {
  id: MembershipTier;
  name: string;
  priceAmount: string;
  billingCycle: string;
  tagline: string;
  features: string[];
}

const DANA_NUMBER_DISPLAY = '0895-3209-50607';
const DANA_NUMBER_RAW = '0895320950607';
const DANA_ACCOUNT_NAME = 'Lisbet';
const WHATSAPP_E164 = '62895320950607';

const PLANS: PlanDefinition[] = [
  {
    id: 'starter',
    name: 'Starter',
    priceAmount: '$0',
    billingCycle: '/month',
    tagline: 'Essential creative tools for personal projects',
    features: [
      'Canvas, Docs & Whiteboard editors',
      'Standard 1× PNG & JPG exports',
      'Starter templates & local storage',
    ],
  },
  {
    id: 'intermediate',
    name: 'Intermediate',
    priceAmount: '$50',
    billingCycle: '/month',
    tagline: 'Expanded creative suite for active creators',
    features: [
      'Full template gallery & vector packs',
      'Multi-page PDF & editable PPTX decks',
      'Custom dimensions & brand palettes',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceAmount: '$100',
    billingCycle: '/month',
    tagline: 'Complete studio access for teams & client work',
    features: [
      'Everything in Intermediate included',
      'Unlimited brand kits & device mockups',
      'HD video timeline & print-ready exports',
    ],
  },
];

export const MembershipModal: React.FC<MembershipModalProps> = ({
  open,
  membership,
  featureNotice,
  suggestedTier,
  onClose,
  onUpdateMembership,
}) => {
  const [step, setStep] = useState<ModalStep>('select');
  const [selectedTier, setSelectedTier] = useState<PaidTier>('intermediate');
  const [copied, setCopied] = useState(false);
  const [waConfirmedCheck, setWaConfirmedCheck] = useState(false);
  const [activatedTier, setActivatedTier] = useState<PaidTier | null>(null);
  const [activatedExpiry, setActivatedExpiry] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setStep('select');
      setSelectedTier(suggestedTier || membership.pendingTier || 'intermediate');
      setCopied(false);
      setWaConfirmedCheck(false);
      setActivatedTier(null);
      setActivatedExpiry(null);
    }
  }, [open, membership.pendingTier, suggestedTier]);

  if (!open) return null;

  const selectedPlan = PLANS.find((p) => p.id === selectedTier) || PLANS[1];
  const currentPlan = PLANS.find((p) => p.id === membership.tier) || PLANS[0];
  const currentExpiry = getMembershipExpiry(membership);
  const remainingDays = getRemainingDays(membership);

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(DANA_NUMBER_RAW);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSelectPaidTier = (tier: PaidTier) => {
    setSelectedTier(tier);
    setWaConfirmedCheck(false);
    setStep('payment');
  };

  const handleMarkPaymentCompleted = () => {
    // Keep active tier unchanged until WhatsApp verification is confirmed
    onUpdateMembership({
      ...membership,
      tier: membership.tier,
      pendingTier: selectedTier,
      paymentSubmittedAt: Date.now(),
    });
    setStep('whatsapp');
  };

  const handleConfirmWhatsAppActivation = () => {
    if (!waConfirmedCheck) return;
    const now = Date.now();
    // If renewing the same paid tier while still active, extend by 30 days from current expiry
    const baseTime =
      membership.tier === selectedTier && currentExpiry && currentExpiry > now
        ? currentExpiry
        : now;
    const nextExpiry = baseTime + MONTHLY_DURATION_MS;

    onUpdateMembership({
      tier: selectedTier,
      pendingTier: null,
      paymentSubmittedAt: membership.paymentSubmittedAt,
      activatedAt: now,
      expiresAt: nextExpiry,
    });
    setActivatedTier(selectedTier);
    setActivatedExpiry(nextExpiry);
    setStep('activated');
  };

  const waMessage = encodeURIComponent(
    `Hello ${DANA_ACCOUNT_NAME}, I have completed my monthly manual DANA payment for the DesignStudio ${selectedPlan.name} (${selectedPlan.priceAmount}/month) membership. Here is my payment screenshot:`
  );
  const whatsappUrl = `https://wa.me/${WHATSAPP_E164}?text=${waMessage}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto ds-scroll bg-white rounded-xl border border-slate-200 shadow-2xl">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-white px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-display font-bold text-slate-900 flex items-center gap-2">
              <Crown className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate">Monthly Membership Plans</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5">
              <span>
                Current Plan:{' '}
                <span className="font-semibold text-slate-800">
                  {currentPlan.name} ({currentPlan.priceAmount}
                  {currentPlan.billingCycle})
                </span>
              </span>
              {membership.tier !== 'starter' && currentExpiry && (
                <span className="text-emerald-700 font-medium">
                  · Active until {formatShortDate(currentExpiry)} ({remainingDays}d left)
                </span>
              )}
              {membership.pendingTier && membership.tier === 'starter' && (
                <span className="text-amber-700 font-medium">
                  · Pending verification (
                  {membership.pendingTier === 'pro' ? 'Pro $100/mo' : 'Intermediate $50/mo'})
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
            aria-label="Close membership modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5">
          {featureNotice && step === 'select' && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 flex items-start gap-2.5 text-xs text-indigo-900">
              <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">{featureNotice}</div>
            </div>
          )}

          {step === 'select' && (
            <>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  Choose Your Monthly Package
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  All paid memberships are billed monthly (30 days per cycle). Select Intermediate ($50/month) or Pro ($100/month) for manual DANA payment instructions, or select your chosen package to confirm your WhatsApp verification.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {PLANS.map((plan) => {
                  const isCurrent = membership.tier === plan.id;
                  const isPending =
                    membership.pendingTier === plan.id && membership.tier === 'starter';
                  const isPro = plan.id === 'pro';
                  const isHighlighted = suggestedTier === plan.id;
                  const canSelect =
                    plan.id !== 'starter' &&
                    !(membership.tier === 'pro' && plan.id === 'intermediate');

                  const actionLabel = isCurrent
                    ? `Renew ${plan.name}`
                    : isPending
                      ? `Continue ${plan.name}`
                      : `Choose ${plan.name}`;

                  return (
                    <div
                      key={plan.id}
                      className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors min-w-0 ${
                        isHighlighted
                          ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500/30'
                          : isCurrent
                            ? 'border-slate-300 bg-slate-50/70'
                            : isPro
                              ? 'border-indigo-300 bg-indigo-50/30'
                              : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="space-y-3">
                        <div>
                          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                            <span className="text-sm font-bold text-slate-900">{plan.name}</span>
                            <div className="text-right tabular-nums whitespace-nowrap shrink-0">
                              <span className="text-lg font-display font-bold text-slate-900">
                                {plan.priceAmount}
                              </span>
                              <span className="text-[11px] font-medium text-slate-500">
                                {plan.billingCycle}
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                            {plan.tagline}
                          </p>
                        </div>

                        <div className="border-t border-slate-200/80 pt-3 space-y-2">
                          {plan.features.map((feat) => (
                            <div key={feat} className="flex items-start gap-2 text-xs text-slate-700">
                              <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {plan.id === 'starter' ? (
                          <div className="w-full py-2.5 px-3 rounded-lg bg-slate-200/70 text-slate-700 text-xs font-semibold text-center">
                            {isCurrent ? 'Current Plan' : 'Base Plan'}
                          </div>
                        ) : canSelect ? (
                          <>
                            {isCurrent && (
                              <div className="text-[11px] font-semibold text-emerald-700 text-center">
                                Active Plan
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSelectPaidTier(plan.id as PaidTier)}
                              className={`w-full min-h-[40px] py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors text-center leading-snug flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 ${
                                isPro
                                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white'
                              }`}
                            >
                              <span>{actionLabel}</span>
                              <span className="whitespace-nowrap opacity-90">
                                ({plan.priceAmount}/mo)
                              </span>
                            </button>
                          </>
                        ) : (
                          <div className="w-full py-2.5 px-3 rounded-lg bg-slate-100 text-slate-400 text-xs font-medium text-center">
                            Included in {currentPlan.name}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {step === 'payment' && (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => setStep('select')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to package selection
              </button>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-xs text-slate-500">Selected Monthly Package</div>
                    <div className="text-base font-display font-bold text-slate-900">
                      {selectedPlan.name} Membership (30 Days)
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Monthly Payment</div>
                    <div className="text-xl font-display font-bold text-indigo-600 tabular-nums">
                      {selectedPlan.priceAmount}
                      <span className="text-xs font-medium text-slate-500">/month</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Smartphone className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>Manual DANA Transfer Details</span>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-500">DANA Number</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular font-bold text-sm text-slate-900">
                          {DANA_NUMBER_DISPLAY}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyNumber}
                          className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-[11px] font-medium text-slate-700 flex items-center gap-1"
                        >
                          {copied ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <span className="text-slate-500">Account Holder Name</span>
                      <span className="font-semibold text-slate-900">{DANA_ACCOUNT_NAME}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <span className="text-slate-500">Billing Cycle</span>
                      <span className="font-semibold text-slate-900">Monthly (30 Days Access)</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <span className="text-slate-500">Transfer Amount</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {selectedPlan.priceAmount}/month ({selectedPlan.name})
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Please send your manual monthly transfer via DANA to{' '}
                    <span className="font-semibold text-slate-900">{DANA_NUMBER_DISPLAY}</span> (
                    {DANA_ACCOUNT_NAME}). After completing the transfer, click{' '}
                    <span className="font-semibold text-slate-900">Payment Completed</span> below.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleMarkPaymentCompleted}
                  className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  Payment Completed
                </button>
              </div>

              {/* WhatsApp Confirmation Activation Box */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-900">
                      Already Sent Payment Proof &amp; Received WhatsApp Reply?
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      If we have replied to your WhatsApp message confirming that your payment was processed, check the confirmation box below and click to activate your{' '}
                      <span className="font-semibold text-slate-900">
                        {selectedPlan.name} ({selectedPlan.priceAmount}/month)
                      </span>{' '}
                      membership for 30 days.
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={waConfirmedCheck}
                    onChange={(e) => setWaConfirmedCheck(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
                  />
                  <span>
                    I confirm that I have already sent my payment screenshot via WhatsApp to{' '}
                    <span className="font-semibold">{DANA_NUMBER_DISPLAY}</span> and received the
                    confirmation reply.
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!waConfirmedCheck}
                  onClick={handleConfirmWhatsAppActivation}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Confirm Already Sent Message via WhatsApp</span>
                </button>
              </div>
            </div>
          )}

          {step === 'whatsapp' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900">
                      Screenshot &amp; Send Payment Proof via WhatsApp
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      Your monthly request for{' '}
                      <span className="font-semibold">
                        {selectedPlan.name} ({selectedPlan.priceAmount}/month)
                      </span>{' '}
                      has been noted. While verification is pending, your active package remains{' '}
                      <span className="font-semibold text-slate-900">
                        {currentPlan.name} ({currentPlan.priceAmount}/month)
                      </span>
                      .
                    </p>
                  </div>
                </div>

                <ol className="space-y-2 text-xs text-slate-700 list-decimal list-inside bg-white border border-amber-200/80 rounded-lg p-3.5">
                  <li>
                    Take a <span className="font-semibold text-slate-900">screenshot</span> of your
                    DANA payment receipt to{' '}
                    <span className="font-mono-tabular font-semibold">{DANA_NUMBER_DISPLAY}</span> (
                    {DANA_ACCOUNT_NAME}).
                  </li>
                  <li>
                    Upload and send the screenshot via WhatsApp to{' '}
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {DANA_NUMBER_DISPLAY}
                    </span>
                    .
                  </li>
                  <li>
                    Payment verification takes{' '}
                    <span className="font-semibold text-slate-900">24 – 48 hours</span>. Until we
                    reply on WhatsApp, your plan remains Starter ($0/month).
                  </li>
                  <li>
                    Once you receive our WhatsApp reply, return here, click{' '}
                    <span className="font-semibold text-slate-900">Membership</span>, choose{' '}
                    <span className="font-semibold text-slate-900">{selectedPlan.name}</span>, and
                    confirm you have sent the message via WhatsApp.
                  </li>
                </ol>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Send Screenshot via WhatsApp</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-lg transition-colors"
                  >
                    Back to Dashboard
                  </button>
                </div>
              </div>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setStep('payment')}
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Already received the WhatsApp confirmation message? Confirm activation now
                </button>
              </div>
            </div>
          )}

          {step === 'activated' && (
            <div className="py-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-lg font-display font-bold text-slate-900">
                  Welcome to{' '}
                  {activatedTier === 'pro' ? 'Pro ($100/month)' : 'Intermediate ($50/month)'}!
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Thank you for becoming a member. Your monthly membership package is now active on
                  your DesignStudio workspace.
                </p>
                {activatedExpiry && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg mt-1">
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Active through {formatShortDate(activatedExpiry)} (30 days)</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors"
              >
                Continue to DesignStudio
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
