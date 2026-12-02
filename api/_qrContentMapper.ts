export interface QRContentSummary {
  [key: string]: string | boolean | undefined;
}

function firstNonEmptyString(...values: unknown[]): string {
  for (const val of values) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed) return trimmed;
    }
  }
  return '';
}

function readContactListValue(
  list: unknown,
  fieldKey: 'number' | 'email',
  legacyFallback: unknown
): string {
  if (Array.isArray(list)) {
    for (const entry of list) {
      if (entry && typeof entry === 'object') {
        const val = (entry as Record<string, unknown>)[fieldKey];
        if (typeof val === 'string' && val.trim()) {
          return val.trim();
        }
      }
    }
  }
  return firstNonEmptyString(legacyFallback);
}

export function formatQRContentAddress(
  content: Record<string, unknown> | null | undefined
): string {
  const c = content || {};
  if (c.addressMode === 'url') {
    return firstNonEmptyString(c.addressUrl, c.address);
  }
  const manualParts = [c.street, c.city, c.state, c.postalCode, c.country]
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
    .map((part) => part.trim());
  if (manualParts.length > 0) {
    return manualParts.join(', ');
  }
  return firstNonEmptyString(c.addressUrl, c.address);
}

/**
 * Mengekstrak ringkasan field kanonis dari `content_data` vCard/Business/URL
 * dengan fallback aman untuk field skema lama.
 */
export function extractQRContentSummary(
  qrType: string,
  contentData: Record<string, unknown> | null | undefined
): QRContentSummary {
  const c = contentData || {};

  if (qrType === 'vcard') {
    const profession = firstNonEmptyString(c.profession, c.title);
    const summary = firstNonEmptyString(c.summary, c.bio);
    return {
      fullName: firstNonEmptyString(c.fullName),
      profession,
      company: firstNonEmptyString(c.company),
      email: readContactListValue(c.emails, 'email', c.email),
      phone: readContactListValue(c.phones, 'number', c.phone),
      website: firstNonEmptyString(c.website),
      address: formatQRContentAddress(c),
      summary,
      designStyle: firstNonEmptyString(c.designStyle) || 'default',
      hasAvatar: typeof c.avatarDataUrl === 'string' && c.avatarDataUrl.length > 0,
      hasBanner: typeof c.bannerDataUrl === 'string' && c.bannerDataUrl.length > 0,
    };
  }

  if (qrType === 'business') {
    const headline = firstNonEmptyString(c.headline, c.subtitle, c.tagline);
    return {
      companyName: firstNonEmptyString(c.companyName),
      headline,
      phone: readContactListValue(c.phones, 'number', c.phone),
      email: readContactListValue(c.emails, 'email', c.email),
      website: firstNonEmptyString(c.website),
      address: formatQRContentAddress(c),
      summary: firstNonEmptyString(c.summary, c.bio),
      designStyle: firstNonEmptyString(c.designStyle) || 'default',
    };
  }

  return {
    url: firstNonEmptyString(c.url),
  };
}

function patchContactArray(
  existingList: unknown,
  fieldKey: 'number' | 'email',
  nextValue: string,
  defaultId: string,
  defaultLabel: string
): Array<Record<string, unknown>> {
  const arr = Array.isArray(existingList)
    ? existingList
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({ ...item }))
    : [];

  if (arr.length === 0) {
    return nextValue
      ? [{ id: defaultId, label: defaultLabel, [fieldKey]: nextValue }]
      : [];
  }

  const targetIdx = arr.findIndex((item) => {
    const cur = item[fieldKey];
    return typeof cur === 'string' && cur.trim().length > 0;
  });
  const idx = targetIdx >= 0 ? targetIdx : 0;
  arr[idx] = { ...arr[idx], [fieldKey]: nextValue };
  return arr;
}

function patchAddressInContent(
  merged: Record<string, unknown>,
  rawNextAddress: string
): void {
  const nextAddress = rawNextAddress.trim();
  const currentAddress = formatQRContentAddress(merged);
  if (nextAddress === currentAddress) {
    return;
  }

  if (!nextAddress) {
    merged.street = '';
    merged.city = '';
    merged.state = '';
    merged.postalCode = '';
    merged.country = '';
    merged.addressUrl = '';
    return;
  }

  if (/^https?:\/\//i.test(nextAddress)) {
    merged.addressMode = 'url';
    merged.addressUrl = nextAddress;
    return;
  }

  merged.addressMode = 'manual';
  merged.street = nextAddress;
  merged.city = '';
  merged.state = '';
  merged.postalCode = '';
  merged.country = '';
  merged.addressUrl = '';
}

/**
 * Menerapkan patch admin pada struktur kanonis `VCardContent` / `BusinessContent` / `UrlContent`
 * tanpa merusak array atau field terstruktur yang tidak berubah.
 */
export function applyAdminQRContentPatch(
  qrType: string,
  existingContent: Record<string, unknown> | null | undefined,
  rawPatch: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...(existingContent || {}) };
  const patch = rawPatch || {};
  const strPatch = (key: string): string | undefined =>
    typeof patch[key] === 'string' ? patch[key].trim() : undefined;

  if (qrType === 'vcard') {
    const fullName = strPatch('fullName');
    const profession = strPatch('profession') ?? strPatch('title');
    const company = strPatch('company');
    const website = strPatch('website');
    const summary = strPatch('summary') ?? strPatch('bio');
    const email = strPatch('email');
    const phone = strPatch('phone');
    const address = strPatch('address');

    if (fullName !== undefined) merged.fullName = fullName;
    if (profession !== undefined) merged.profession = profession;
    if (company !== undefined) merged.company = company;
    if (website !== undefined) merged.website = website;
    if (summary !== undefined) merged.summary = summary;
    if (email !== undefined && email !== readContactListValue(merged.emails, 'email', merged.email)) {
      merged.emails = patchContactArray(merged.emails, 'email', email, 'email-1', 'Kerja');
    }
    if (phone !== undefined && phone !== readContactListValue(merged.phones, 'number', merged.phone)) {
      merged.phones = patchContactArray(merged.phones, 'number', phone, 'phone-1', 'Cara Kerja');
    }
    if (address !== undefined) {
      patchAddressInContent(merged, address);
    }
    return merged;
  }

  if (qrType === 'business') {
    const companyName = strPatch('companyName');
    const headline = strPatch('headline') ?? strPatch('tagline');
    const website = strPatch('website');
    const summary = strPatch('summary') ?? strPatch('bio');
    const email = strPatch('email');
    const phone = strPatch('phone');
    const address = strPatch('address');

    if (companyName !== undefined) merged.companyName = companyName;
    if (headline !== undefined) merged.headline = headline;
    if (website !== undefined) merged.website = website;
    if (summary !== undefined) merged.summary = summary;
    if (email !== undefined && email !== readContactListValue(merged.emails, 'email', merged.email)) {
      merged.emails = patchContactArray(merged.emails, 'email', email, 'b-email-1', 'Kerja');
    }
    if (phone !== undefined && phone !== readContactListValue(merged.phones, 'number', merged.phone)) {
      merged.phones = patchContactArray(merged.phones, 'number', phone, 'b-phone-1', 'Cara Kerja');
    }
    if (address !== undefined) {
      patchAddressInContent(merged, address);
    }
    return merged;
  }

  const nextUrl = strPatch('url');
  if (nextUrl !== undefined) {
    merged.url = nextUrl;
  }
  return merged;
}
