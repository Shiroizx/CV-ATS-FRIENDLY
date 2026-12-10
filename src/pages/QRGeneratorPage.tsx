import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  FolderClock,
  HelpCircle,
  Loader2,
  QrCode,
  Save,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  BusinessContent,
  QRAllowedDomainOption,
  QRContentData,
  QRPartnerContext,
  QRPasswordOptions,
  QRStyleOptions,
  QRType,
  SavedQRCode,
  UrlContent,
  VCardContent,
  WizardStep,
} from '../types/qrGenerator';
import {
  DEFAULT_QR_STYLE,
  INITIAL_BUSINESS_CONTENT,
  INITIAL_URL_CONTENT,
  INITIAL_VCARD_CONTENT,
} from '../types/qrGenerator';
import {
  CUSTOM_DOMAIN_CREDIT_COST,
  PUBLIC_QR_DOMAIN,
  checkQRScannability,
  generateDomainCandidates,
  generateShortCode,
  getQRDisplayTitle,
  isFreePartnerVCardRule,
  normalizePublicQRDomain,
  normalizeUrl,
  resolveUrlQRPayload,
  resolveVCardBrutalismPalette,
  sanitizeSubdomainInput,
  validateQRForm,
  validateSubdomainSlug,
} from '../lib/qrHelpers';
import {
  normalizeVCardDesignStyle,
  resolveVCardThemePalette,
} from '../lib/vcardThemes';
import { exportQRFile } from '../lib/qrExport';
import {
  DEFAULT_ALLOWED_DOMAIN_OPTION,
  checkQRSlugAvailable,
  consumeQRDownloadCredit,
  deleteQRCode,
  exchangePartnerSsoToken,
  filterAvailableDomainSuggestions,
  getAllowedQRDomains,
  getQRCodeById,
  saveUserQR,
  syncPartnerQREvent,
  verifyQRPartnerToken,
} from '../lib/qrService';
import type { SlugAvailabilityStatus } from '../components/qr-generator/QRDomainSelectorCard';
import { getRemainingDownloads, precheckDownloadQuota } from '../lib/downloadCredit';
import type { DownloadCreditInfo } from '../lib/downloadCredit';
import { buildQrDownloadHashes, resolveQrConsumeHash } from '../lib/downloadHash';
import { showReDownloadRateLimitAlert } from '../lib/downloadAlerts';
import { useAuth } from '../contexts/AuthContext';
import {
  showConfirm,
  showDownloadLimitReached,
  showError,
  showInfo,
  showSuccess,
  showToast,
} from '../utils/swal';
import QRStepIndicator from '../components/qr-generator/QRStepIndicator';
import QRTypeSelector from '../components/qr-generator/QRTypeSelector';
import QRUrlContentForm from '../components/qr-generator/QRUrlContentForm';
import QRVCardContentForm from '../components/qr-generator/QRVCardContentForm';
import QRBusinessContentForm from '../components/qr-generator/QRBusinessContentForm';
import QRCustomizer from '../components/qr-generator/QRCustomizer';
import QRPreview from '../components/qr-generator/QRPreview';
import AdSenseBanner from '../components/ads/AdSenseBanner';
import ServiceRatingModal from '../components/feedback/ServiceRatingModal';
import { canPromptServiceRating, markServiceRatingPrompted } from '../lib/engagementService';

const DRAFT_STORAGE_KEY = 'freebuild_qr_draft_v1';
const DRAFT_PWD_KEY = 'freebuild_qr_pwd_v1';
const PARTNER_TOKEN_STORAGE_KEY = 'freebuild_qr_partner_token_v1';

function readStoredPartnerToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = sessionStorage.getItem(PARTNER_TOKEN_STORAGE_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function storePartnerToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token && token.trim()) {
      sessionStorage.setItem(PARTNER_TOKEN_STORAGE_KEY, token.trim());
    } else {
      sessionStorage.removeItem(PARTNER_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

function buildPartnerCallbackUrl(
  partner: QRPartnerContext,
  saved: SavedQRCode,
  liveUrl: string
): string | null {
  if (!partner.returnUrl) return null;
  try {
    const url = new URL(partner.returnUrl);
    url.searchParams.set('qr_id', saved.id);
    url.searchParams.set('slug', saved.short_code);
    url.searchParams.set(
      'domain',
      normalizePublicQRDomain(saved.public_domain || partner.domain)
    );
    url.searchParams.set('url', liveUrl);
    url.searchParams.set('title', saved.title || '');
    if (partner.callbackState) {
      url.searchParams.set('state', partner.callbackState);
    }
    return url.toString();
  } catch {
    return null;
  }
}

const QR_TYPE_LABELS: Partial<Record<QRType, string>> = {
  url: 'URL Situs Web',
  vcard: 'vCard',
  business: 'Halaman Bisnis',
};

interface StoredQRDraft {
  step: WizardStep;
  maxReachedStep: WizardStep;
  content: QRContentData;
  style: QRStyleOptions;
  shortCode: string;
  ownerUserId?: string | null;
}

function coerceContentData(
  raw: Partial<QRContentData> | null | undefined,
  explicitType?: QRType
): QRContentData {
  const targetType = explicitType || raw?.type;
  if (targetType === 'vcard') {
    const vc = (raw || {}) as Partial<VCardContent>;
    return {
      ...INITIAL_VCARD_CONTENT,
      ...vc,
      type: 'vcard',
      designStyle: normalizeVCardDesignStyle(vc.designStyle),
      brutalismPalette: vc.brutalismPalette
        ? resolveVCardBrutalismPalette(vc.brutalismPalette)
        : INITIAL_VCARD_CONTENT.brutalismPalette,
      editorialPalette: vc.editorialPalette
        ? resolveVCardThemePalette('editorial', vc.editorialPalette)
        : undefined,
      executivePalette: vc.executivePalette
        ? resolveVCardThemePalette('executive', vc.executivePalette)
        : undefined,
      bentoPalette: vc.bentoPalette
        ? resolveVCardThemePalette('bento', vc.bentoPalette)
        : undefined,
      phones:
        Array.isArray(vc.phones) && vc.phones.length > 0
          ? vc.phones
          : INITIAL_VCARD_CONTENT.phones,
      emails:
        Array.isArray(vc.emails) && vc.emails.length > 0
          ? vc.emails
          : INITIAL_VCARD_CONTENT.emails,
      socials: Array.isArray(vc.socials) ? vc.socials : [],
      skills: Array.isArray(vc.skills) ? vc.skills : [],
    };
  }
  if (targetType === 'business') {
    const biz = (raw || {}) as Partial<BusinessContent>;
    return {
      ...INITIAL_BUSINESS_CONTENT,
      ...biz,
      type: 'business',
      designStyle: normalizeVCardDesignStyle(biz.designStyle),
      brutalismPalette: biz.brutalismPalette
        ? resolveVCardBrutalismPalette(biz.brutalismPalette)
        : INITIAL_BUSINESS_CONTENT.brutalismPalette,
      editorialPalette: biz.editorialPalette
        ? resolveVCardThemePalette('editorial', biz.editorialPalette)
        : undefined,
      executivePalette: biz.executivePalette
        ? resolveVCardThemePalette('executive', biz.executivePalette)
        : undefined,
      bentoPalette: biz.bentoPalette
        ? resolveVCardThemePalette('bento', biz.bentoPalette)
        : undefined,
      buttons: Array.isArray(biz.buttons) ? biz.buttons : INITIAL_BUSINESS_CONTENT.buttons,
      weekdayGroupIntervals:
        Array.isArray(biz.weekdayGroupIntervals) && biz.weekdayGroupIntervals.length > 0
          ? biz.weekdayGroupIntervals
          : INITIAL_BUSINESS_CONTENT.weekdayGroupIntervals,
      days: {
        ...INITIAL_BUSINESS_CONTENT.days,
        ...(biz.days || {}),
      },
      phones:
        Array.isArray(biz.phones) && biz.phones.length > 0
          ? biz.phones
          : INITIAL_BUSINESS_CONTENT.phones,
      emails:
        Array.isArray(biz.emails) && biz.emails.length > 0
          ? biz.emails
          : INITIAL_BUSINESS_CONTENT.emails,
      facilities: Array.isArray(biz.facilities) ? biz.facilities : [],
      socials: Array.isArray(biz.socials) ? biz.socials : [],
    };
  }
  const u = (raw || {}) as Partial<UrlContent>;
  return { ...INITIAL_URL_CONTENT, ...u, type: 'url' };
}

function readQRDraft(
  hasEditId: boolean,
  explicitQueryType: string | null,
  currentUserId: string | null
): StoredQRDraft | null {
  if (hasEditId || typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredQRDraft>;
    if (!parsed.content || !parsed.style) return null;
    if (
      currentUserId &&
      parsed.ownerUserId &&
      parsed.ownerUserId !== currentUserId
    ) {
      return null;
    }
    const coercedContent = coerceContentData(parsed.content);
    if (
      (explicitQueryType === 'url' ||
        explicitQueryType === 'vcard' ||
        explicitQueryType === 'business') &&
      coercedContent.type !== explicitQueryType
    ) {
      return null;
    }
    return {
      step: parsed.step === 2 || parsed.step === 3 ? parsed.step : 1,
      maxReachedStep:
        parsed.maxReachedStep === 3 ? 3 : parsed.maxReachedStep === 2 ? 2 : 1,
      content: coercedContent,
      style: { ...DEFAULT_QR_STYLE, ...parsed.style },
      shortCode:
        typeof parsed.shortCode === 'string' && parsed.shortCode.length >= 3
          ? parsed.shortCode
          : generateShortCode(8),
      ownerUserId: parsed.ownerUserId ?? null,
    };
  } catch {
    return null;
  }
}

function readDraftPassword(
  hasEditId: boolean,
  hasValidDraft: boolean
): QRPasswordOptions {
  if (hasEditId || !hasValidDraft || typeof window === 'undefined') {
    return { enabled: false, password: '', alreadyProtected: false };
  }
  try {
    const raw = sessionStorage.getItem(DRAFT_PWD_KEY);
    if (!raw) return { enabled: false, password: '', alreadyProtected: false };
    const parsed = JSON.parse(raw) as { enabled?: boolean };
    return {
      enabled: Boolean(parsed.enabled),
      password: '',
      alreadyProtected: false,
    };
  } catch {
    return { enabled: false, password: '', alreadyProtected: false };
  }
}

function persistQRDraft(
  step: WizardStep,
  maxReachedStep: WizardStep,
  content: QRContentData,
  style: QRStyleOptions,
  passwordOpts: QRPasswordOptions,
  shortCode: string,
  ownerUserId: string | null
): void {
  try {
    const payload: StoredQRDraft = {
      step,
      maxReachedStep,
      content,
      style,
      shortCode,
      ownerUserId,
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    sessionStorage.setItem(
      DRAFT_PWD_KEY,
      JSON.stringify({ enabled: Boolean(passwordOpts.enabled) })
    );
  } catch {
    // Abaikan jika storage browser penuh
  }
}

function clearQRDraft(): void {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    sessionStorage.removeItem(DRAFT_PWD_KEY);
  } catch {
    // Abaikan error akses storage
  }
}

export default function QRGeneratorPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, partnerMeta } = useAuth();

  const initialQueryPartnerToken = searchParams.get('partner_token')?.trim() || null;
  const initialQueryType = searchParams.get('type')?.trim().toLowerCase() || null;
  const hasFreshPartnerLaunchRef = useRef<boolean>(Boolean(initialQueryPartnerToken));
  const partnerPrefillAppliedRef = useRef<boolean>(false);
  const ssoExchangedTokenRef = useRef<string | null>(null);

  const [partnerToken, setPartnerToken] = useState<string | null>(() => {
    if (initialQueryPartnerToken) {
      storePartnerToken(initialQueryPartnerToken);
      return initialQueryPartnerToken;
    }
    return readStoredPartnerToken();
  });
  const [isProvisioningPartner, setIsProvisioningPartner] = useState<boolean>(() =>
    Boolean(initialQueryPartnerToken)
  );
  const [pendingPartnerEditId, setPendingPartnerEditId] = useState<string | null>(null);
  const [partnerContext, setPartnerContext] = useState<QRPartnerContext | null>(null);
  const [partnerError, setPartnerError] = useState<string | null>(null);
  const [partnerCallbackUrl, setPartnerCallbackUrl] = useState<string | null>(null);
  const [allowedDomainsFromServer, setAllowedDomainsFromServer] = useState<
    QRAllowedDomainOption[]
  >([DEFAULT_ALLOWED_DOMAIN_OPTION]);

  const [initialDraft] = useState<StoredQRDraft | null>(() =>
    readQRDraft(
      Boolean(id) || Boolean(initialQueryPartnerToken),
      initialQueryType,
      user?.id ?? null
    )
  );

  const [step, setStep] = useState<WizardStep>(() => {
    if (initialDraft) return initialDraft.step;
    if (initialQueryType === 'vcard' || initialQueryType === 'business' || initialQueryPartnerToken) {
      return 2;
    }
    return 1;
  });
  const [maxReachedStep, setMaxReachedStep] = useState<WizardStep>(() => {
    if (initialDraft) return initialDraft.maxReachedStep;
    if (initialQueryType === 'vcard' || initialQueryType === 'business' || initialQueryPartnerToken) {
      return 2;
    }
    return 1;
  });
  const [selectedType, setSelectedType] = useState<QRType | null>(() => {
    if (initialDraft) return initialDraft.content.type;
    if (initialQueryType === 'business') return 'business';
    if (initialQueryType === 'vcard' || initialQueryPartnerToken) return 'vcard';
    return 'url';
  });
  const [content, setContent] = useState<QRContentData>(() => {
    if (initialDraft) return initialDraft.content;
    if (initialQueryType === 'business') return INITIAL_BUSINESS_CONTENT;
    if (initialQueryType === 'vcard' || initialQueryPartnerToken) return INITIAL_VCARD_CONTENT;
    return INITIAL_URL_CONTENT;
  });
  const [splashPreviewNonce, setSplashPreviewNonce] = useState(0);
  const [style, setStyle] = useState<QRStyleOptions>(
    () => initialDraft?.style ?? DEFAULT_QR_STYLE
  );
  const [passwordOpts, setPasswordOpts] = useState<QRPasswordOptions>(() =>
    readDraftPassword(
      Boolean(id) || Boolean(initialQueryPartnerToken),
      Boolean(initialDraft)
    )
  );
  const [shortCode, setShortCode] = useState<string>(
    () => initialDraft?.shortCode ?? generateShortCode(8)
  );
  const [defaultShortCode, setDefaultShortCode] = useState<string>(() => {
    const mode = initialDraft?.style.domainMode ?? 'default';
    return mode === 'default' && initialDraft?.shortCode
      ? initialDraft.shortCode
      : generateShortCode(8);
  });
  const [customSlugInput, setCustomSlugInput] = useState<string>(() =>
    initialDraft?.style.domainMode === 'custom' ? initialDraft.shortCode : ''
  );
  const [slugCheckResult, setSlugCheckResult] = useState<{
    slug: string;
    domain: string;
    status: 'available' | 'taken';
  } | null>(null);
  const [verifiedSuggestions, setVerifiedSuggestions] = useState<{
    key: string;
    items: string[];
  } | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [prevParamId, setPrevParamId] = useState<string | undefined>(id);
  const [loadedDataId, setLoadedDataId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [creditInfo, setCreditInfo] = useState<DownloadCreditInfo | null>(null);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [hoveredType, setHoveredType] = useState<QRType | null>(null);
  const [hasDownloaded, setHasDownloaded] = useState(false);
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [lastQrAction, setLastQrAction] = useState('Download QR Code');

  if (prevParamId !== id) {
    setPrevParamId(id);
    if (!id) {
      const freshCode = generateShortCode(8);
      setStep(1);
      setMaxReachedStep(1);
      setSelectedType('url');
      setContent(INITIAL_URL_CONTENT);
      setStyle(DEFAULT_QR_STYLE);
      setPasswordOpts({ enabled: false, password: '', alreadyProtected: false });
      setShortCode(freshCode);
      setDefaultShortCode(freshCode);
      setCustomSlugInput('');
      setSlugCheckResult(null);
      setSavedId(null);
      setLoadedDataId(null);
      setHasUnsavedChanges(false);
      setHasDownloaded(false);
      setErrors({});
    }
  }

  const displayedCredit = user ? creditInfo : null;
  const isLoadingEdit = Boolean(id && user && loadedDataId !== id);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void getRemainingDownloads(true).then((info) => {
      if (!cancelled) setCreditInfo(info);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Bersihkan query partner_token dari URL bar setelah disimpan di sessionStorage
  useEffect(() => {
    if (!searchParams.has('partner_token')) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('partner_token');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  // Auto-SSO & Verifikasi Signed Partner Token (dari Dashboard Laravel Nara Institute)
  useEffect(() => {
    if (!partnerToken) return;

    let cancelled = false;

    const applyVerifiedContext = (
      context: QRPartnerContext,
      resolvedEditQrId: string | null,
      isFreshLaunch: boolean
    ) => {
      setPartnerError(null);
      setPartnerContext(context);

      // Jika datang untuk mengedit vCard yang sudah ada, tunggu AuthContext.user sinkron lalu arahkan ke editor QR-nya
      const targetEditId = resolvedEditQrId || context.editQrId || '';
      if (targetEditId && !context.createNew && !id && isFreshLaunch) {
        hasFreshPartnerLaunchRef.current = false;
        setPendingPartnerEditId(targetEditId);
        return;
      }

      // Prefill otomatis data vCard & domain partner untuk sesi baru
      if (!id && !savedId && !partnerPrefillAppliedRef.current) {
        partnerPrefillAppliedRef.current = true;
        const cleanSuggestedSlug = sanitizeSubdomainInput(context.suggestedSlug || '');

        if (isFreshLaunch) {
          setSelectedType('vcard');
          setStep(2);
          setMaxReachedStep(2);
          setContent({
            ...INITIAL_VCARD_CONTENT,
            qrName: context.userName ? `vCard ${context.userName}` : '',
            fullName: context.userName || '',
            company: context.userCompany || context.orgName || '',
            profession: context.userPosition || '',
            website: context.userWebsite || `https://${context.domain}`,
            emails: context.userEmail
              ? [{ id: 'email-1', label: 'Kerja', email: context.userEmail }]
              : INITIAL_VCARD_CONTENT.emails,
            phones: context.userPhone
              ? [{ id: 'phone-1', label: 'Cara Kerja', number: context.userPhone }]
              : INITIAL_VCARD_CONTENT.phones,
          });
        }

        setStyle((prev) => ({
          ...prev,
          publicDomain: context.domain,
          domainMode: cleanSuggestedSlug ? 'custom' : prev.domainMode ?? 'custom',
        }));

        if (cleanSuggestedSlug && isFreshLaunch) {
          setCustomSlugInput(cleanSuggestedSlug);
          setShortCode(cleanSuggestedSlug);
        }
      }
    };

    const runPartnerHandshake = async () => {
      const isFresh = hasFreshPartnerLaunchRef.current;

      // Jalankan Auto-SSO provision & auto-login saat pertama kali mendarat dari Dashboard Nara
      if (isFresh && ssoExchangedTokenRef.current !== partnerToken) {
        ssoExchangedTokenRef.current = partnerToken;
        setIsProvisioningPartner(true);
        const ssoRes = await exchangePartnerSsoToken(partnerToken);
        if (cancelled) return;

        if (ssoRes.ok && ssoRes.context) {
          setIsProvisioningPartner(false);
          applyVerifiedContext(
            ssoRes.context,
            ssoRes.resolvedEditQrId || null,
            true
          );
          return;
        }

        // Jika bukan error 404 dev lokal, tampilkan error SSO dan hentikan
        if (!ssoRes.apiUnavailable) {
          setIsProvisioningPartner(false);
          setPartnerContext(null);
          setPartnerError(
            ssoRes.error || 'Gagal menyiapkan akun partner. Coba buka ulang dari Dashboard Nara.'
          );
          storePartnerToken(null);
          setPartnerToken(null);
          return;
        }
      }

      // Fallback dev lokal / sesi yang sudah login: verifikasi via Supabase RPC
      const { context, error } = await verifyQRPartnerToken(partnerToken);
      if (cancelled) return;
      setIsProvisioningPartner(false);

      if (error || !context) {
        setPartnerContext(null);
        setPartnerError(error || 'Token integrasi partner tidak valid.');
        storePartnerToken(null);
        setPartnerToken(null);
        return;
      }

      applyVerifiedContext(context, context.editQrId || null, isFresh);
    };

    void runPartnerHandshake();

    return () => {
      cancelled = true;
    };
  }, [partnerToken, id, savedId, navigate]);

  // Tunggu AuthContext.user benar-benar terisi pasca verifyOtp sebelum pindah ke route /qr-generator/:id (ProtectedRoute)
  useEffect(() => {
    if (!pendingPartnerEditId || !user || id) return;
    navigate(`/qr-generator/${pendingPartnerEditId}`, { replace: true });
  }, [pendingPartnerEditId, user, id, navigate]);

  // Ambil daftar base domain yang diizinkan (freebuildcv.tech + domain partner terverifikasi)
  useEffect(() => {
    let cancelled = false;
    void getAllowedQRDomains(partnerContext?.token ?? partnerToken).then((domains) => {
      if (!cancelled) {
        setAllowedDomainsFromServer(domains);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user, partnerContext?.token, partnerToken]);

  const availableDomains = useMemo<QRAllowedDomainOption[]>(() => {
    const byDomain = new Map<string, QRAllowedDomainOption>();
    for (const item of allowedDomainsFromServer) {
      byDomain.set(normalizePublicQRDomain(item.domain), item);
    }
    if (partnerContext) {
      byDomain.set(normalizePublicQRDomain(partnerContext.domain), {
        domain: normalizePublicQRDomain(partnerContext.domain),
        orgSlug: partnerContext.orgSlug,
        orgName: partnerContext.orgName,
        waiveCredit: partnerContext.waiveCredit,
        authSource: 'partner_token',
      });
    }
    const currentStyleDomain = normalizePublicQRDomain(style.publicDomain);
    if (savedId && currentStyleDomain !== PUBLIC_QR_DOMAIN && !byDomain.has(currentStyleDomain)) {
      byDomain.set(currentStyleDomain, {
        domain: currentStyleDomain,
        orgSlug: currentStyleDomain.split('.')[0] || 'partner',
        orgName: currentStyleDomain,
        waiveCredit: true,
        authSource: 'partner_token',
      });
    }
    if (!byDomain.has(PUBLIC_QR_DOMAIN)) {
      byDomain.set(PUBLIC_QR_DOMAIN, DEFAULT_ALLOWED_DOMAIN_OPTION);
    }
    return Array.from(byDomain.values()).sort((a, b) => {
      if (a.domain === PUBLIC_QR_DOMAIN && b.domain !== PUBLIC_QR_DOMAIN) return 1;
      if (a.domain !== PUBLIC_QR_DOMAIN && b.domain === PUBLIC_QR_DOMAIN) return -1;
      return a.domain.localeCompare(b.domain);
    });
  }, [allowedDomainsFromServer, partnerContext, savedId, style.publicDomain]);

  const selectedPublicDomain = useMemo(() => {
    const candidate = normalizePublicQRDomain(style.publicDomain);
    if (availableDomains.some((d) => d.domain === candidate)) {
      return candidate;
    }
    return PUBLIC_QR_DOMAIN;
  }, [style.publicDomain, availableDomains]);

  const selectedDomainOption = useMemo(
    () =>
      availableDomains.find((d) => d.domain === selectedPublicDomain) ??
      DEFAULT_ALLOWED_DOMAIN_OPTION,
    [availableDomains, selectedPublicDomain]
  );

  // Kebijakan partner: HANYA vCard dengan domain resmi partner (mis. narainstitute.net) yang gratis (0 kredit).
  // Fitur QR lain (URL, Halaman Bisnis) dan domain freebuildcv.tech tetap terkena kredit normal!
  const isFreePartnerVCard = isFreePartnerVCardRule(
    content.type,
    selectedPublicDomain,
    selectedDomainOption.waiveCredit
  );
  const waiveCustomDomainCredit = isFreePartnerVCard;

  // Cek ketersediaan subdomain kustom saat user mengetik di langkah 3
  useEffect(() => {
    if (step !== 3) return;
    if ((style.domainMode ?? 'default') !== 'custom') return;
    const clean = sanitizeSubdomainInput(customSlugInput);
    if (!validateSubdomainSlug(clean).valid) return;
    const paidMatchesCurrent =
      (style.paidCustomDomainSlug === clean ||
        style.paidCustomDomainSlug === `${selectedPublicDomain}:${clean}`) &&
      Boolean(savedId);
    if (paidMatchesCurrent) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      void checkQRSlugAvailable(clean, savedId, selectedPublicDomain).then(
        ({ available, checkSkipped }) => {
          if (!cancelled && !checkSkipped) {
            setSlugCheckResult({
              slug: clean,
              domain: selectedPublicDomain,
              status: available ? 'available' : 'taken',
            });
          } else if (!cancelled && checkSkipped) {
            setSlugCheckResult({
              slug: clean,
              domain: selectedPublicDomain,
              status: 'available',
            });
          }
        }
      );
    }, 380);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    step,
    style.domainMode,
    style.paidCustomDomainSlug,
    customSlugInput,
    savedId,
    selectedPublicDomain,
  ]);

  // Simpan draft otomatis di browser agar tidak hilang saat pengguna diarahkan ke Login/Register
  useEffect(() => {
    if (id || savedId) return;
    const hasDraftData =
      content.type === 'vcard'
        ? Boolean(content.fullName.trim() || content.qrName.trim() || content.avatarDataUrl)
        : content.type === 'business'
          ? Boolean(content.companyName.trim() || content.qrName.trim() || content.coverDataUrl)
          : Boolean(content.url.trim() || content.qrName.trim());
    if (!hasDraftData && step === 1) return;
    persistQRDraft(
      step,
      maxReachedStep,
      content,
      style,
      passwordOpts,
      shortCode,
      user?.id ?? null
    );
  }, [id, savedId, step, maxReachedStep, content, style, passwordOpts, shortCode, user?.id]);

  // Muat QR tersimpan jika ada parameter /:id
  useEffect(() => {
    if (!id || !user || loadedDataId === id) {
      return;
    }

    let cancelled = false;
    void getQRCodeById(id).then(({ data, error }) => {
      if (cancelled) return;
      setLoadedDataId(id);
      if (error || !data) {
        void showError(
          'Gagal Memuat QR',
          error?.message || 'Data QR tidak ditemukan atau Anda tidak memiliki akses.'
        );
        navigate('/my-qr-codes');
        return;
      }

      const loadedDomain = normalizePublicQRDomain(
        data.public_domain || data.style_options?.publicDomain
      );
      const loadedStyle: QRStyleOptions = {
        ...DEFAULT_QR_STYLE,
        ...data.style_options,
        publicDomain: loadedDomain,
      };
      const loadedMode = loadedStyle.domainMode ?? 'default';
      setSavedId(data.id);
      setShortCode(data.short_code);
      setDefaultShortCode(
        loadedMode === 'default' ? data.short_code : generateShortCode(8)
      );
      setCustomSlugInput(loadedMode === 'custom' ? data.short_code : '');
      setSelectedType(data.qr_type);
      setContent(coerceContentData(data.content_data, data.qr_type));
      setStyle(loadedStyle);
      setPasswordOpts({
        enabled: data.requires_password,
        password: '',
        alreadyProtected: data.requires_password,
      });
      setStep(3);
      setMaxReachedStep(3);
      setHasUnsavedChanges(false);
    });

    return () => {
      cancelled = true;
    };
  }, [id, user, loadedDataId, navigate]);

  const candidateSuggestions = useMemo(
    () => generateDomainCandidates(content, defaultShortCode, 14),
    [content, defaultShortCode]
  );

  const suggestionCheckKey = `${selectedPublicDomain}:${savedId || ''}:${candidateSuggestions.join(',')}`;

  // Saring 4 saran nama domain agar subdomain yang sudah terpakai QR lain otomatis tidak disarankan
  useEffect(() => {
    if (step !== 3) return;
    let cancelled = false;
    void filterAvailableDomainSuggestions(
      candidateSuggestions,
      savedId,
      selectedPublicDomain,
      4
    ).then((items) => {
      if (!cancelled) {
        setVerifiedSuggestions({ key: suggestionCheckKey, items });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [step, candidateSuggestions, savedId, selectedPublicDomain, suggestionCheckKey]);

  const checkingSuggestions = Boolean(
    step === 3 && verifiedSuggestions?.key !== suggestionCheckKey
  );
  const domainSuggestions = useMemo(
    () =>
      verifiedSuggestions?.key === suggestionCheckKey
        ? verifiedSuggestions.items
        : candidateSuggestions.slice(0, 4),
    [verifiedSuggestions, suggestionCheckKey, candidateSuggestions]
  );

  const cleanCustomSlug = sanitizeSubdomainInput(customSlugInput);
  const domainAvailability: SlugAvailabilityStatus =
    (style.domainMode ?? 'default') !== 'custom' ||
    !validateSubdomainSlug(cleanCustomSlug).valid
      ? 'idle'
      : (style.paidCustomDomainSlug === cleanCustomSlug ||
            style.paidCustomDomainSlug ===
              `${selectedPublicDomain}:${cleanCustomSlug}`) &&
          savedId
        ? 'available'
        : slugCheckResult?.slug === cleanCustomSlug &&
            slugCheckResult?.domain === selectedPublicDomain
          ? slugCheckResult.status
          : 'checking';

  const activeSlug =
    style.domainMode === 'custom'
      ? cleanCustomSlug || shortCode
      : shortCode;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.freebuildcv.tech';
  const qrPayload = resolveUrlQRPayload(
    origin,
    activeSlug,
    style.domainMode ?? 'default',
    selectedPublicDomain
  );

  const clearDomainError = () => {
    if (errors.customDomain) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.customDomain;
        return copy;
      });
    }
  };

  const handleSelectPublicDomain = (nextDomain: string) => {
    const normalized = normalizePublicQRDomain(nextDomain);
    setStyle((prev) => ({
      ...prev,
      publicDomain: normalized,
      domainMode:
        normalized !== PUBLIC_QR_DOMAIN && (prev.domainMode ?? 'default') === 'default'
          ? 'custom'
          : prev.domainMode ?? 'default',
    }));
    setSlugCheckResult(null);
    setHasUnsavedChanges(true);
    setHasDownloaded(false);
    clearDomainError();
  };

  const handleSelectDefaultDomain = () => {
    setStyle((prev) => ({ ...prev, domainMode: 'default' }));
    setShortCode(defaultShortCode);
    setHasUnsavedChanges(true);
    setHasDownloaded(false);
    clearDomainError();
  };

  const handleSelectSuggestedDomain = (slug: string) => {
    setStyle((prev) => ({ ...prev, domainMode: 'suggested' }));
    setShortCode(slug);
    setHasUnsavedChanges(true);
    setHasDownloaded(false);
    clearDomainError();
  };

  const handleSelectCustomDomainMode = () => {
    setStyle((prev) => ({ ...prev, domainMode: 'custom' }));
    const clean = sanitizeSubdomainInput(customSlugInput);
    if (clean) setShortCode(clean);
    setHasUnsavedChanges(true);
    setHasDownloaded(false);
    clearDomainError();
  };

  const handleChangeCustomDomainInput = (raw: string) => {
    const typingClean = sanitizeSubdomainInput(raw, false);
    setCustomSlugInput(typingClean);
    const finalized = sanitizeSubdomainInput(typingClean, true);
    setStyle((prev) =>
      prev.domainMode === 'custom' ? prev : { ...prev, domainMode: 'custom' }
    );
    if (finalized) {
      setShortCode(finalized);
    }
    setHasUnsavedChanges(true);
    setHasDownloaded(false);
    clearDomainError();
  };

  const updateContent = (next: QRContentData) => {
    setContent(next);
    setHasUnsavedChanges(true);
    setHasDownloaded(false);
    if (Object.keys(errors).length > 0) {
      setErrors((prev): Record<string, string> => {
        if (!prev.password) return {};
        return { password: prev.password };
      });
    }
  };

  const updateStyle = (next: QRStyleOptions) => {
    setStyle(next);
    setHasUnsavedChanges(true);
    setHasDownloaded(false);
  };

  const updatePassword = (next: QRPasswordOptions) => {
    setPasswordOpts(next);
    setHasUnsavedChanges(true);
    setHasDownloaded(false);
    if (errors.password) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.password;
        return copy;
      });
    }
  };

  const handleSelectType = (type: QRType) => {
    setSelectedType(type);
    if (type === 'vcard' && content.type !== 'vcard') {
      setContent(INITIAL_VCARD_CONTENT);
      setHasUnsavedChanges(false);
      setHasDownloaded(false);
      setErrors({});
    } else if (type === 'business' && content.type !== 'business') {
      setContent(INITIAL_BUSINESS_CONTENT);
      setHasUnsavedChanges(false);
      setHasDownloaded(false);
      setErrors({});
    } else if (type === 'url' && content.type !== 'url') {
      setContent(INITIAL_URL_CONTENT);
      setHasUnsavedChanges(false);
      setHasDownloaded(false);
      setErrors({});
    }
    setStep(2);
    setMaxReachedStep((prev) => (prev < 2 ? 2 : prev));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const normalizeContentForSave = (raw: QRContentData): QRContentData => {
    if (raw.type === 'vcard') {
      return {
        ...raw,
        qrName: raw.qrName.trim(),
        fullName: raw.fullName.trim(),
        website: raw.website.trim() ? normalizeUrl(raw.website) : '',
        company: raw.company.trim(),
        profession: raw.profession.trim(),
        summary: raw.summary.trim(),
        addressUrl: raw.addressUrl.trim() ? normalizeUrl(raw.addressUrl) : '',
        phones: raw.phones.map((p) => ({ ...p, number: p.number.trim() })),
        emails: raw.emails.map((em) => ({ ...em, email: em.email.trim() })),
        socials: raw.socials
          .filter((s) => s.url.trim().length > 0)
          .map((s) => ({ ...s, url: normalizeUrl(s.url), label: s.label.trim() })),
      };
    }
    if (raw.type === 'business') {
      return {
        ...raw,
        qrName: raw.qrName.trim(),
        companyName: raw.companyName.trim(),
        headline: raw.headline.trim(),
        subtitle: raw.subtitle.trim(),
        contactName: raw.contactName.trim(),
        summary: raw.summary.trim(),
        website: raw.website.trim() ? normalizeUrl(raw.website) : '',
        addressUrl: raw.addressUrl.trim() ? normalizeUrl(raw.addressUrl) : '',
        buttons: raw.buttons
          .filter((b) => b.label.trim().length > 0 || b.url.trim().length > 0)
          .map((b) => ({
            ...b,
            label: b.label.trim(),
            url: b.url.trim() ? normalizeUrl(b.url) : '',
          })),
        phones: raw.phones.map((p) => ({ ...p, number: p.number.trim() })),
        emails: raw.emails.map((em) => ({ ...em, email: em.email.trim() })),
        socials: raw.socials
          .filter((s) => s.url.trim().length > 0)
          .map((s) => ({ ...s, url: normalizeUrl(s.url), label: s.label.trim() })),
      };
    }
    return {
      type: 'url',
      url: normalizeUrl(raw.url),
      qrName: raw.qrName.trim(),
    };
  };

  const isUsingCustomDomain = (style.domainMode ?? 'default') === 'custom';
  const isCustomDomainPaid = Boolean(
    waiveCustomDomainCredit ||
      (isUsingCustomDomain &&
        style.paidCustomDomainSlug &&
        (style.paidCustomDomainSlug === activeSlug ||
          style.paidCustomDomainSlug === `${selectedPublicDomain}:${activeSlug}`))
  );
  const needsCustomDomainCharge = Boolean(
    isUsingCustomDomain && !isCustomDomainPaid
  );

  const handleInvalidValidation = (validationErrors: Record<string, string>) => {
    setErrors(validationErrors);
    const buttonErrKey = Object.keys(validationErrors).find((k) =>
      k.startsWith('button_')
    );
    const step2Err =
      validationErrors.url ||
      validationErrors.fullName ||
      validationErrors.companyName ||
      (buttonErrKey ? validationErrors[buttonErrKey] : undefined) ||
      validationErrors.website ||
      validationErrors.emails ||
      validationErrors.socials ||
      validationErrors.addressUrl;
    if (step2Err) {
      setStep(2);
    }
    void showToast(
      'error',
      step2Err ||
        validationErrors.customDomain ||
        validationErrors.password ||
        'Periksa kembali data QR Anda.'
    );
  };

  const markCustomDomainPaidOnSavedRow = async (
    savedRow: SavedQRCode,
    paidStyle: QRStyleOptions
  ): Promise<SavedQRCode> => {
    const coercedContent = coerceContentData(savedRow.content_data, savedRow.qr_type);
    const { data: updatedRow } = await saveUserQR({
      id: savedRow.id,
      shortCode: savedRow.short_code,
      publicDomain: savedRow.public_domain || paidStyle.publicDomain || PUBLIC_QR_DOMAIN,
      partnerToken: partnerContext?.token ?? partnerToken,
      orgSlug: savedRow.org_slug ?? null,
      externalOwnerRef: savedRow.external_owner_ref ?? null,
      qrType: savedRow.qr_type,
      title: savedRow.title,
      content: coercedContent,
      style: paidStyle,
      passwordEnabled: savedRow.requires_password,
    });
    return updatedRow ?? { ...savedRow, style_options: paidStyle };
  };

  const revertUnpaidCustomDomain = async (
    savedRow: SavedQRCode,
    hadExistingSavedId: boolean,
    fallbackStyle: QRStyleOptions
  ): Promise<void> => {
    if (!hadExistingSavedId) {
      await deleteQRCode(savedRow.id, savedRow);
      setSavedId(null);
      return;
    }
    const revertedStyle: QRStyleOptions = {
      ...fallbackStyle,
      domainMode: 'default',
      publicDomain: PUBLIC_QR_DOMAIN,
    };
    const coercedContent = coerceContentData(savedRow.content_data, savedRow.qr_type);
    await saveUserQR({
      id: savedRow.id,
      shortCode: defaultShortCode,
      publicDomain: PUBLIC_QR_DOMAIN,
      qrType: savedRow.qr_type,
      title: savedRow.title,
      content: coercedContent,
      style: revertedStyle,
      passwordEnabled: savedRow.requires_password,
    });
    setStyle(revertedStyle);
    setShortCode(defaultShortCode);
  };

  const handleSaveToSupabase = async (options?: {
    skipCreditCharge?: boolean;
    styleOverride?: QRStyleOptions;
  }): Promise<{ ok: boolean; saved?: SavedQRCode; liveUrl?: string; callbackUrl?: string | null }> => {
    const validation = validateQRForm(content, passwordOpts);
    if (!validation.isValid) {
      handleInvalidValidation(validation.errors);
      return { ok: false };
    }

    const activeStyle = options?.styleOverride ?? style;
    const activeDomainMode = activeStyle.domainMode ?? 'default';
    const targetDomain = normalizePublicQRDomain(
      activeStyle.publicDomain || selectedPublicDomain
    );

    if (activeDomainMode === 'custom') {
      const domainCheck = validateSubdomainSlug(activeSlug);
      if (!domainCheck.valid) {
        handleInvalidValidation({
          customDomain: domainCheck.error || 'Nama domain kustom tidak valid.',
        });
        return { ok: false };
      }
    }

    if (activeDomainMode !== 'default') {
      const avail = await checkQRSlugAvailable(activeSlug, savedId, targetDomain);
      if (!avail.available) {
        handleInvalidValidation({
          customDomain:
            activeDomainMode === 'custom'
              ? `Nama domain "${activeSlug}.${targetDomain}" sudah dipakai QR lain. Pilih nama lain.`
              : `Saran domain "${activeSlug}.${targetDomain}" sudah dipakai QR lain, pilih saran lainnya.`,
        });
        return { ok: false };
      }
    }

    const willChargeCustomDomain = Boolean(
      needsCustomDomainCharge && !options?.skipCreditCharge
    );
    const normalizedContent = normalizeContentForSave(content);
    const paidSlugMarker =
      targetDomain === PUBLIC_QR_DOMAIN ? activeSlug : `${targetDomain}:${activeSlug}`;
    const styleWithoutNewPaidMarker: QRStyleOptions = {
      ...(options?.styleOverride ?? style),
      publicDomain: targetDomain,
    };

    if (willChargeCustomDomain) {
      const { recordHash: customPrecheckHash } = buildQrDownloadHashes({
        shortCode: activeSlug,
        publicDomain: targetDomain,
        qrType: normalizedContent.type,
        content: normalizedContent,
        style: styleWithoutNewPaidMarker as unknown as Record<string, unknown>,
        requiresPassword: passwordOpts.enabled,
      });
      const preCheck = await precheckDownloadQuota(
        true,
        CUSTOM_DOMAIN_CREDIT_COST,
        customPrecheckHash
      );
      setCreditInfo({
        count: preCheck.count,
        max: preCheck.max,
        remaining: preCheck.remaining,
        downloadedHashes: preCheck.downloadedHashes,
      });
      if (!preCheck.allowed) {
        if (preCheck.rateLimited) {
          await showReDownloadRateLimitAlert(preCheck.retryAfterSeconds ?? 30);
        } else {
          await showError(
            'Kredit Tidak Cukup',
            `Memakai nama domain kustom sendiri memakan ${CUSTOM_DOMAIN_CREDIT_COST} kredit sekaligus (sisa kredit Anda: ${preCheck.remaining}/${preCheck.max}). Pilih salah satu dari 4 saran domain gratis agar hemat kredit!`
          );
        }
        return { ok: false };
      }
      const confirmRes = await showConfirm(
        'Aktifkan Custom Domain?',
        `Menggunakan nama domain kustom "${activeSlug}.${targetDomain}" memakan ${CUSTOM_DOMAIN_CREDIT_COST} kredit sekaligus. Sisa kredit Anda setelah disimpan: ${preCheck.remaining - CUSTOM_DOMAIN_CREDIT_COST}/${preCheck.max}.`,
        `Ya, Pakai ${CUSTOM_DOMAIN_CREDIT_COST} Kredit`,
        'Batal'
      );
      if (!confirmRes.isConfirmed) return { ok: false };
    }

    const hadExistingSavedId = Boolean(savedId);

    setIsSaving(true);
    const { data, error } = await saveUserQR({
      id: savedId,
      shortCode: activeSlug,
      publicDomain: targetDomain,
      partnerToken: partnerContext?.token ?? partnerToken,
      orgSlug:
        targetDomain !== PUBLIC_QR_DOMAIN
          ? partnerContext?.orgSlug || partnerMeta?.orgSlug || selectedDomainOption.orgSlug
          : null,
      externalOwnerRef: partnerContext?.externalUserId || partnerMeta?.laravelUserId || null,
      qrType: normalizedContent.type,
      title: getQRDisplayTitle(normalizedContent),
      content: normalizedContent,
      style: styleWithoutNewPaidMarker,
      passwordEnabled: passwordOpts.enabled,
      newPassword: passwordOpts.password,
    });
    setIsSaving(false);

    if (error || !data) {
      await showError(
        'Gagal Menyimpan',
        error?.message || 'Tidak dapat menyimpan Kode QR Anda. Silakan coba lagi.'
      );
      return { ok: false };
    }

    let finalRow: SavedQRCode = data;
    let finalStyleToKeep: QRStyleOptions = {
      ...styleWithoutNewPaidMarker,
      logoDataUrl: data.style_options?.logoDataUrl ?? styleWithoutNewPaidMarker.logoDataUrl,
    };

    if (willChargeCustomDomain) {
      const { recordHash: customDomainHash } = buildQrDownloadHashes({
        shortCode: data.short_code,
        publicDomain: data.public_domain || targetDomain,
        qrType: data.qr_type,
        content: data.content_data,
        style: {
          ...DEFAULT_QR_STYLE,
          ...data.style_options,
        } as unknown as Record<string, unknown>,
        requiresPassword: data.requires_password,
      });
      const creditRes = await consumeQRDownloadCredit(
        `Custom Domain (${activeSlug}.${targetDomain})`,
        CUSTOM_DOMAIN_CREDIT_COST,
        customDomainHash
      );
      setCreditInfo(creditRes.credit);
      if (!creditRes.allowed) {
        await revertUnpaidCustomDomain(data, hadExistingSavedId, style);
        if (creditRes.rateLimited) {
          await showReDownloadRateLimitAlert(creditRes.retryAfterSeconds ?? 30);
        } else {
          await showDownloadLimitReached(creditRes.credit.count, creditRes.credit.max);
        }
        return { ok: false };
      }

      const paidStyle: QRStyleOptions = {
        ...finalStyleToKeep,
        paidCustomDomainSlug: paidSlugMarker,
      };
      finalRow = await markCustomDomainPaidOnSavedRow(data, paidStyle);
      finalStyleToKeep = paidStyle;
    }

    const savedDomain = normalizePublicQRDomain(finalRow.public_domain || targetDomain);
    const liveUrl = resolveUrlQRPayload(
      origin,
      finalRow.short_code,
      finalStyleToKeep.domainMode ?? 'default',
      savedDomain
    );
    const callbackUrl = partnerContext
      ? buildPartnerCallbackUrl(partnerContext, finalRow, liveUrl)
      : null;

    // Sinkronisasi otomatis 2 arah ke MySQL Laravel Nara Institute via Webhook server-to-server
    if (savedDomain !== PUBLIC_QR_DOMAIN) {
      void syncPartnerQREvent({
        event: 'saved',
        qrId: finalRow.id,
        slug: finalRow.short_code,
        domain: savedDomain,
        url: liveUrl,
        title: finalRow.title,
        qrType: finalRow.qr_type,
        externalUserId: partnerContext?.externalUserId || partnerMeta?.laravelUserId,
      });
    }

    setContent(coerceContentData(finalRow.content_data, finalRow.qr_type));
    setStyle(finalStyleToKeep);
    setSavedId(finalRow.id);
    setShortCode(finalRow.short_code);
    setPartnerCallbackUrl(callbackUrl);
    setPasswordOpts({
      enabled: finalRow.requires_password,
      password: '',
      alreadyProtected: finalRow.requires_password,
    });
    setHasUnsavedChanges(false);
    clearQRDraft();

    if (!id) {
      setPrevParamId(finalRow.id);
      setLoadedDataId(finalRow.id);
      navigate(`/qr-generator/${finalRow.id}`, { replace: true });
    }
    return { ok: true, saved: finalRow, liveUrl, callbackUrl };
  };

  const handleNext = () => {
    if (step === 1) {
      if (
        selectedType !== 'url' &&
        selectedType !== 'vcard' &&
        selectedType !== 'business'
      ) {
        void showToast(
          'info',
          'Pilih URL Situs Web, vCard, atau Halaman Bisnis untuk melanjutkan.'
        );
        return;
      }
      setStep(2);
      setMaxReachedStep((prev) => (prev < 2 ? 2 : prev));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (step === 2) {
      const check = validateQRForm(content, { enabled: false, password: '' });
      if (!check.isValid) {
        handleInvalidValidation(check.errors);
        return;
      }
      setErrors({});
      setStep(3);
      setMaxReachedStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    if (step === 1) {
      navigate('/');
      return;
    }
    setStep((prev) => (prev === 3 ? 2 : 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const redirectToLoginForDownload = () => {
    const validation = validateQRForm(content, passwordOpts);
    if (!validation.isValid) {
      handleInvalidValidation(validation.errors);
      return;
    }

    persistQRDraft(
      step,
      maxReachedStep,
      content,
      style,
      passwordOpts,
      shortCode,
      user?.id ?? null
    );
    navigate('/login', { state: { from: '/qr-generator' } });
  };

  const handleExportQR = async (format: 'png' | 'jpg' | 'svg') => {
    setShowDownloadMenu(false);

    if (!user) {
      redirectToLoginForDownload();
      return;
    }

    const validation = validateQRForm(content, passwordOpts);
    if (!validation.isValid) {
      handleInvalidValidation(validation.errors);
      return;
    }

    if (isUsingCustomDomain) {
      const domainCheck = validateSubdomainSlug(activeSlug);
      if (!domainCheck.valid) {
        handleInvalidValidation({
          customDomain: domainCheck.error || 'Nama domain kustom tidak valid.',
        });
        return;
      }
    }

    const scannability = checkQRScannability(style);
    if (scannability.warnings.length > 0) {
      const res = await showConfirm(
        'Kontras QR Rendah',
        `${scannability.warnings[0]} Tetap lanjutkan mengunduh?`,
        'Ya, Tetap Unduh',
        'Perbaiki Dulu'
      );
      if (!res.isConfirmed) return;
    }

    const requiredCreditCost = isFreePartnerVCard
      ? 0
      : needsCustomDomainCharge
        ? CUSTOM_DOMAIN_CREDIT_COST
        : 1;
    const hadExistingSavedId = Boolean(savedId);

    setIsExporting(true);
    try {
      const normalizedContent = normalizeContentForSave(content);
      const paidSlugMarker =
        selectedPublicDomain === PUBLIC_QR_DOMAIN
          ? activeSlug
          : `${selectedPublicDomain}:${activeSlug}`;
      const nextStyle: QRStyleOptions = {
        ...DEFAULT_QR_STYLE,
        ...style,
        publicDomain: selectedPublicDomain,
      };
      const { precheckHash, recordHash: precheckRecordHash } = buildQrDownloadHashes({
        shortCode: activeSlug,
        publicDomain: selectedPublicDomain,
        qrType: normalizedContent.type,
        content: normalizedContent,
        style: nextStyle as unknown as Record<string, unknown>,
        requiresPassword: passwordOpts.enabled,
        newPassword: passwordOpts.password,
      });

      let knownDownloadedHashes: string[] | undefined = creditInfo?.downloadedHashes;
      if (requiredCreditCost > 0) {
        const preCheck = await precheckDownloadQuota(true, requiredCreditCost, precheckHash);
        knownDownloadedHashes = preCheck.downloadedHashes ?? knownDownloadedHashes;
        setCreditInfo({
          count: preCheck.count,
          max: preCheck.max,
          remaining: preCheck.remaining,
          downloadedHashes: knownDownloadedHashes,
        });
        if (!preCheck.allowed) {
          if (preCheck.rateLimited) {
            await showReDownloadRateLimitAlert(preCheck.retryAfterSeconds ?? 30);
          } else if (needsCustomDomainCharge) {
            await showError(
              'Kredit Tidak Cukup',
              `Mengaktifkan custom domain sendiri memakan ${CUSTOM_DOMAIN_CREDIT_COST} kredit sekaligus (sisa kredit Anda: ${preCheck.remaining}/${preCheck.max}). Pilih salah satu dari 4 saran domain gratis agar tetap 1 kredit.`
            );
          } else {
            await showDownloadLimitReached(preCheck.count, preCheck.max);
          }
          return;
        }

        if (needsCustomDomainCharge && !preCheck.alreadyPaid) {
          const confirmDomain = await showConfirm(
            'Gunakan 3 Kredit Sekaligus?',
            `Mengaktifkan & mengunduh QR dengan domain kustom "${activeSlug}.${selectedPublicDomain}" akan memakan ${CUSTOM_DOMAIN_CREDIT_COST} kredit sekaligus. Sisa kredit setelahnya: ${preCheck.remaining - CUSTOM_DOMAIN_CREDIT_COST}/${preCheck.max}.`,
            `Ya, Lanjutkan (${CUSTOM_DOMAIN_CREDIT_COST} Kredit)`,
            'Batal'
          );
          if (!confirmDomain.isConfirmed) return;
        }
      }

      const saveResult = await handleSaveToSupabase({
        skipCreditCharge: true,
        styleOverride: nextStyle,
      });
      if (!saveResult.ok) return;

      const titleSlug = getQRDisplayTitle(content);
      const exportPayload = resolveUrlQRPayload(
        origin,
        activeSlug,
        nextStyle.domainMode ?? 'default',
        selectedPublicDomain
      );
      await exportQRFile(exportPayload, nextStyle, format, titleSlug);

      let latestCredit = creditInfo;
      let wasDeduplicated = false;
      if (requiredCreditCost > 0) {
        const savedRow = saveResult.saved;
        const finalSavedHash = savedRow
          ? buildQrDownloadHashes({
              shortCode: savedRow.short_code,
              publicDomain: savedRow.public_domain || selectedPublicDomain,
              qrType: savedRow.qr_type,
              content: savedRow.content_data,
              style: {
                ...DEFAULT_QR_STYLE,
                ...savedRow.style_options,
              } as unknown as Record<string, unknown>,
              requiresPassword: savedRow.requires_password,
            }).recordHash
          : precheckRecordHash;
        const hashToConsume = resolveQrConsumeHash({
          precheckHash,
          precheckRecordHash,
          finalSavedHash,
          downloadedHashes: knownDownloadedHashes,
        });

        const { allowed, deduplicated, rateLimited, retryAfterSeconds, credit } =
          await consumeQRDownloadCredit(
            needsCustomDomainCharge
              ? `${titleSlug} (${activeSlug}.${selectedPublicDomain} - ${format.toUpperCase()})`
              : `${titleSlug} (${format.toUpperCase()})`,
            requiredCreditCost,
            hashToConsume
          );
        latestCredit = credit;
        wasDeduplicated = deduplicated;
        setCreditInfo(credit);
        if (!allowed) {
          if (needsCustomDomainCharge && savedRow) {
            await revertUnpaidCustomDomain(savedRow, hadExistingSavedId, style);
          }
          if (rateLimited) {
            await showReDownloadRateLimitAlert(retryAfterSeconds ?? 30);
          } else {
            await showDownloadLimitReached(credit.count, credit.max);
          }
          return;
        }

        if (needsCustomDomainCharge && savedRow) {
          const paidStyle: QRStyleOptions = {
            ...nextStyle,
            logoDataUrl: savedRow.style_options?.logoDataUrl ?? nextStyle.logoDataUrl,
            paidCustomDomainSlug: paidSlugMarker,
          };
          await markCustomDomainPaidOnSavedRow(savedRow, paidStyle);
          setStyle(paidStyle);
        }
      }

      setHasDownloaded(true);
      if (canPromptServiceRating('qr_generator')) {
        markServiceRatingPrompted('qr_generator');
        setLastQrAction(`Download QR ${format.toUpperCase()}`);
        setRatingModalOpen(true);
      }
      if (saveResult.callbackUrl && partnerContext) {
        const syncConfirm = await showConfirm(
          'Berhasil Disimpan & Diunduh',
          `QR vCard (${format.toUpperCase()}) telah diunduh untuk ${saveResult.liveUrl || exportPayload}${isFreePartnerVCard ? ' (Gratis Partner • 0 Kredit)' : wasDeduplicated ? ' (Unduh Ulang • 0 Kredit)' : ''} dan disinkronkan otomatis ke ${partnerContext.orgName}. Ingin kembali ke Dashboard ${partnerContext.orgName} sekarang?`,
          `Kembali ke Dashboard ${partnerContext.orgName}`,
          'Tetap di Sini'
        );
        if (syncConfirm.isConfirmed) {
          storePartnerToken(null);
          window.location.href = saveResult.callbackUrl;
        }
      } else {
        void showSuccess(
          'Berhasil Disimpan & Diunduh',
          isFreePartnerVCard
            ? `Kode QR vCard (${format.toUpperCase()}) telah diunduh (Gratis Partner • 0 Kredit) dan tersimpan di akun Anda serta disinkronkan ke Nara Institute.`
            : wasDeduplicated
              ? `Kode QR (${format.toUpperCase()}) berhasil diunduh ulang dengan 0 Kredit karena data tidak berubah. Sisa kredit: ${latestCredit?.remaining ?? '-'}/${latestCredit?.max ?? '-'}.`
              : `Kode QR (${format.toUpperCase()}) telah diunduh dan tersimpan di akun Anda. Sisa kredit download: ${latestCredit?.remaining ?? '-'}/${latestCredit?.max ?? '-'}.`
        );
      }
    } catch (err) {
      await showError(
        'Gagal Mengekspor QR',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat file QR.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleShowHelp = () => {
    void showInfo(
      'Panduan Generator Kode QR',
      '1. Pilih jenis Kode QR (URL Situs Web, vCard, atau Halaman Bisnis).\n2. Lengkapi konten profil, jam buka, tombol aksi, atau tautan tujuan.\n3. Kustomisasi bingkai, pola titik, domain, logo, dan kata sandi opsional. Setiap QR tersimpan aman di akun Anda dan dapat dikelola lewat menu Riwayat QR.'
    );
  };

  if (isProvisioningPartner) {
    return (
      <div className="min-h-[82vh] flex items-center justify-center p-4 bg-[#f7f9fc]">
        <div className="w-full max-w-md bg-white rounded-3xl border border-indigo-200/80 shadow-xl p-8 text-center space-y-5">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-2xl bg-indigo-500/15 animate-ping" />
            <div className="relative w-16 h-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold uppercase tracking-wider">
              <Building2 className="w-3.5 h-3.5" />
              Partner Auto-SSO
            </span>
            <h1 className="text-xl font-extrabold text-zinc-900">
              Menyiapkan Akun Partner Anda...
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Tunggu sebentar, akun partner Anda sedang dipersiapkan dan masuk otomatis menggunakan data profil Anda.
            </p>
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-indigo-600 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (isLoadingEdit) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-3 bg-[#f7f9fc]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium text-zinc-600">Memuat data QR Code...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-28">
      {/* Sub-header Builder */}
      <div className="bg-white/80 backdrop-blur-xs border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-bold text-zinc-900 truncate block">
                QR Code Generator
              </span>
            </div>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
              {QR_TYPE_LABELS[selectedType ?? 'url'] || 'URL Situs Web'}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {displayedCredit && (
              <Link
                to="/download-history"
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  displayedCredit.remaining === 0
                    ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                    : displayedCredit.remaining <= 2
                      ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                }`}
                title="Lihat riwayat dan sisa kredit download"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  Kredit: {displayedCredit.remaining}/{displayedCredit.max}
                </span>
              </Link>
            )}

            {user && (
              <Link
                to="/my-qr-codes"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <FolderClock className="w-4 h-4 text-zinc-500" />
                <span className="hidden sm:inline">Riwayat QR</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleShowHelp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              Bantuan
            </button>
          </div>
        </div>
      </div>

      {/* Banner Integrasi Partner (mis. dari Dashboard Laravel Nara Institute) */}
      {(partnerContext || partnerError) && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
          {partnerContext ? (
            <div className="rounded-2xl bg-indigo-50/90 border border-indigo-200 px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-indigo-950 flex items-center gap-2 flex-wrap">
                    <span>Terhubung dengan {partnerContext.orgName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-mono font-bold">
                      *.{partnerContext.domain}
                    </span>
                  </p>
                  <p className="text-xs text-indigo-800/85 mt-0.5">
                    {partnerCallbackUrl
                      ? 'vCard Anda sudah aktif. Klik tombol di samping untuk menyinkronkan link ke Dashboard Nara Institute.'
                      : `Isi data & pilih gaya vCard Anda, lalu di Langkah 3 pilih domain kustom *.${partnerContext.domain}${partnerContext.waiveCredit ? ' (gratis tanpa potongan 3 kredit)' : ''}.`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {partnerCallbackUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      storePartnerToken(null);
                      window.location.href = partnerCallbackUrl;
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Sinkron &amp; Kembali ke {partnerContext.orgName}
                  </button>
                ) : partnerContext.returnUrl ? (
                  <a
                    href={new URL(partnerContext.returnUrl).origin}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-100/60 border border-indigo-200 text-indigo-800 text-xs font-semibold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Dashboard {partnerContext.orgName}
                  </a>
                ) : null}
              </div>
            </div>
          ) : partnerError ? (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>{partnerError}</span>
              </div>
              <button
                type="button"
                onClick={() => setPartnerError(null)}
                className="text-amber-700 hover:text-amber-900 p-1 cursor-pointer"
                aria-label="Tutup peringatan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* Konten Utama 2 Kolom */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Panel Kiri: Wizard */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.2 }}
                >
                  <QRTypeSelector
                    selected={selectedType}
                    onSelect={handleSelectType}
                    onHover={setHoveredType}
                  />
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key={`step-2-${content.type}`}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.2 }}
                >
                  {content.type === 'vcard' ? (
                    <QRVCardContentForm
                      content={content}
                      errors={errors}
                      onChange={updateContent}
                      onPreviewSplash={() => setSplashPreviewNonce((n) => n + 1)}
                    />
                  ) : content.type === 'business' ? (
                    <QRBusinessContentForm
                      content={content}
                      errors={errors}
                      onChange={updateContent}
                      onPreviewSplash={() => setSplashPreviewNonce((n) => n + 1)}
                    />
                  ) : (
                    <QRUrlContentForm
                      content={content}
                      errors={errors}
                      onChange={updateContent}
                    />
                  )}
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.2 }}
                >
                  <QRCustomizer
                    qrTypeLabel={QR_TYPE_LABELS[selectedType ?? 'url'] || 'URL Situs Web'}
                    style={style}
                    passwordOpts={passwordOpts}
                    errors={errors}
                    onChangeStyle={updateStyle}
                    onChangePassword={updatePassword}
                    activeSlug={activeSlug}
                    defaultShortCode={defaultShortCode}
                    selectedPublicDomain={selectedPublicDomain}
                    availableDomains={availableDomains}
                    waiveCustomDomainCredit={waiveCustomDomainCredit}
                    domainSuggestions={domainSuggestions}
                    checkingSuggestions={checkingSuggestions}
                    customSlugInput={customSlugInput}
                    domainAvailability={domainAvailability}
                    creditRemaining={displayedCredit ? displayedCredit.remaining : null}
                    onSelectPublicDomain={handleSelectPublicDomain}
                    onSelectDefaultDomain={handleSelectDefaultDomain}
                    onSelectSuggestedDomain={handleSelectSuggestedDomain}
                    onSelectCustomDomainMode={handleSelectCustomDomainMode}
                    onChangeCustomDomainInput={handleChangeCustomDomainInput}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <AdSenseBanner placement="qr_generator" compact className="mt-6 mb-24" />
          </div>

          {/* Panel Kanan: Sticky Mockup Ponsel (Desktop) */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
            <QRPreview
              step={step}
              hoveredType={hoveredType}
              splashTrigger={splashPreviewNonce}
              content={content}
              style={style}
              qrPayload={qrPayload}
              passwordEnabled={passwordOpts.enabled}
              isActivated={Boolean(savedId)}
              isAuthenticated={Boolean(user)}
              isSaved={Boolean(savedId) && !hasUnsavedChanges}
              isSaving={isSaving}
              isExporting={isExporting}
              showWatermark={!hasDownloaded}
              creditInfo={displayedCredit}
              onDownload={(format) => void handleExportQR(format)}
            />
          </div>
        </div>
      </div>

      {/* Tombol Melayang Pratinjau (Mobile) */}
      <button
        type="button"
        onClick={() => setShowMobilePreview(true)}
        className="lg:hidden fixed bottom-24 right-5 z-30 inline-flex items-center gap-2 px-5 py-3 rounded-full bg-zinc-900 text-white text-sm font-semibold shadow-xl hover:bg-zinc-800 active:scale-95 transition-all"
      >
        <Eye className="w-4 h-4" />
        Pratinjau
      </button>

      {/* Modal Pratinjau Mobile */}
      {showMobilePreview && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative bg-[#f7f9fc] rounded-3xl w-full max-w-md p-5 pt-12 max-h-[92vh] overflow-y-auto shadow-2xl">
            <button
              type="button"
              onClick={() => setShowMobilePreview(false)}
              className="absolute top-3.5 right-3.5 p-2 rounded-full bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100"
              aria-label="Tutup pratinjau"
            >
              <X className="w-5 h-5" />
            </button>
            <QRPreview
              step={step}
              hoveredType={hoveredType}
              splashTrigger={splashPreviewNonce}
              content={content}
              style={style}
              qrPayload={qrPayload}
              passwordEnabled={passwordOpts.enabled}
              isActivated={Boolean(savedId)}
              isAuthenticated={Boolean(user)}
              isSaved={Boolean(savedId) && !hasUnsavedChanges}
              isSaving={isSaving}
              isExporting={isExporting}
              showWatermark={!hasDownloaded}
              creditInfo={displayedCredit}
              onDownload={(format) => void handleExportQR(format)}
            />
          </div>
        </div>
      )}

      {/* Bilah Navigasi Bawah Tetap (sesuai contoh image) */}
      <footer className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-zinc-200 shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>

          <div className="hidden md:block">
            <QRStepIndicator
              currentStep={step}
              maxReachedStep={maxReachedStep}
              onStepClick={(target) => {
                setStep(target);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>

          <div className="relative flex items-center gap-2.5">
            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
              >
                <span>Berikutnya</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    if (!user) {
                      redirectToLoginForDownload();
                      return;
                    }
                    void handleSaveToSupabase().then((res) => {
                      if (!res.ok) return;
                      if (res.callbackUrl && partnerContext) {
                        void showConfirm(
                          'Tersimpan & Siap Disinkronkan',
                          `vCard Anda aktif di ${res.liveUrl}. Ingin langsung kembali & menyimpan link ini ke Dashboard ${partnerContext.orgName}?`,
                          `Sinkron ke ${partnerContext.orgName}`,
                          'Tetap di Sini'
                        ).then((choice) => {
                          if (choice.isConfirmed && res.callbackUrl) {
                            storePartnerToken(null);
                            window.location.href = res.callbackUrl;
                          }
                        });
                      } else {
                        void showSuccess(
                          'Tersimpan',
                          `Kode QR Anda berhasil disimpan${res.liveUrl ? ` (${res.liveUrl})` : ' ke akun Anda'}.`
                        );
                      }
                    });
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{savedId ? 'Perbarui' : 'Simpan'}</span>
                </button>

                <button
                  type="button"
                  disabled={isSaving || isExporting}
                  onClick={() => {
                    if (!user) {
                      redirectToLoginForDownload();
                      return;
                    }
                    setShowDownloadMenu((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-2 px-5 sm:px-6 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-bold shadow-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  <span>Unduh QR</span>
                  <ChevronDown className="w-4 h-4" />
                </button>

                {showDownloadMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowDownloadMenu(false)}
                    />
                    <div className="absolute right-0 bottom-14 w-52 bg-white rounded-2xl border border-zinc-200 shadow-xl py-1.5 z-50">
                      <button
                        type="button"
                        onClick={() => void handleExportQR('png')}
                        className="w-full px-4 py-2.5 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-50 flex items-center gap-2.5"
                      >
                        <Download className="w-4 h-4 text-blue-600" />
                        Unduh PNG (HD)
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportQR('jpg')}
                        className="w-full px-4 py-2.5 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-50 flex items-center gap-2.5"
                      >
                        <Download className="w-4 h-4 text-zinc-600" />
                        Unduh JPG
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportQR('svg')}
                        className="w-full px-4 py-2.5 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-50 flex items-center gap-2.5"
                      >
                        <Download className="w-4 h-4 text-emerald-600" />
                        Unduh SVG (Vektor)
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </footer>

      <ServiceRatingModal
        open={ratingModalOpen}
        onClose={() => setRatingModalOpen(false)}
        serviceKey="qr_generator"
        actionLabel={lastQrAction}
      />
    </div>
  );
}
