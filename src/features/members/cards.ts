import QRCode from "qrcode";

import type { ClubDTO, MemberDTO } from "@/lib/types";

export type MembershipQRPayload = {
  memberId: string;
  clubId: string;
  issuedAt: string;
  expiresAt: string;
};

export type MembershipQRValidationResult = {
  valid: boolean;
  memberId?: string;
  clubId?: string;
  error?: string;
};

export type MembershipCardData = {
  memberName: string;
  clubName: string;
  memberId: string;
  clubId: string;
  qrDataUrl: string;
  payload: MembershipQRPayload;
  validUntil: string;
  templateHtml: string;
  templateSvg: string;
};

function addYears(date: Date, years: number): Date {
  const copy = new Date(date);
  copy.setUTCFullYear(copy.getUTCFullYear() + years);
  return copy;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildMemberName(member: MemberDTO): string {
  return `${member.firstName ?? ""} ${member.lastName ?? ""}`.trim() || "Member";
}

function buildPayload(memberId: string, clubId: string): MembershipQRPayload {
  const issuedAt = new Date();
  const expiresAt = addYears(issuedAt, 1);

  return {
    memberId,
    clubId,
    issuedAt: issuedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

function renderMembershipCardHtml(args: {
  memberName: string;
  clubName: string;
  memberId: string;
  validUntil: string;
  qrDataUrl: string;
}): string {
  const { memberName, clubName, memberId, validUntil, qrDataUrl } = args;

  return `
    <article class="membership-card">
      <div class="membership-card__header">
        <div class="membership-card__logo" aria-hidden="true">Club logo</div>
        <div>
          <p class="membership-card__eyebrow">Digital membership card</p>
          <h2>${escapeHtml(clubName)}</h2>
        </div>
      </div>
      <div class="membership-card__body">
        <div>
          <p class="membership-card__label">Member</p>
          <p class="membership-card__value">${escapeHtml(memberName)}</p>
        </div>
        <div>
          <p class="membership-card__label">Member ID</p>
          <p class="membership-card__value">${escapeHtml(memberId)}</p>
        </div>
        <div>
          <p class="membership-card__label">Valid until</p>
          <p class="membership-card__value">${escapeHtml(new Date(validUntil).toLocaleDateString())}</p>
        </div>
        <img class="membership-card__qr" src="${escapeHtml(qrDataUrl)}" alt="Membership QR code" />
      </div>
    </article>
  `.trim();
}

function renderMembershipCardSvg(args: {
  memberName: string;
  clubName: string;
  memberId: string;
  validUntil: string;
  qrDataUrl: string;
}): string {
  const { memberName, clubName, memberId, validUntil, qrDataUrl } = args;
  const validUntilLabel = new Date(validUntil).toLocaleDateString();

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="760" height="420" viewBox="0 0 760 420" role="img" aria-label="Membership card for ${escapeHtml(memberName)}">
      <rect x="0" y="0" width="760" height="420" rx="28" fill="#0f172a" />
      <rect x="18" y="18" width="724" height="384" rx="22" fill="#111827" stroke="#1f2937" />
      <rect x="38" y="38" width="110" height="110" rx="18" fill="#1f2937" />
      <text x="93" y="94" fill="#f9fafb" font-size="18" font-family="Arial, sans-serif" text-anchor="middle">Club</text>
      <text x="93" y="116" fill="#94a3b8" font-size="14" font-family="Arial, sans-serif" text-anchor="middle">logo</text>
      <text x="172" y="76" fill="#94a3b8" font-size="18" font-family="Arial, sans-serif">Digital membership card</text>
      <text x="172" y="112" fill="#f9fafb" font-size="32" font-weight="700" font-family="Arial, sans-serif">${escapeHtml(clubName)}</text>
      <text x="172" y="148" fill="#cbd5e1" font-size="20" font-family="Arial, sans-serif">${escapeHtml(memberName)}</text>
      <text x="172" y="184" fill="#94a3b8" font-size="16" font-family="Arial, sans-serif">Member ID</text>
      <text x="172" y="208" fill="#f9fafb" font-size="24" font-weight="700" font-family="Arial, sans-serif">${escapeHtml(memberId)}</text>
      <text x="172" y="244" fill="#94a3b8" font-size="16" font-family="Arial, sans-serif">Valid until</text>
      <text x="172" y="268" fill="#f9fafb" font-size="24" font-weight="700" font-family="Arial, sans-serif">${escapeHtml(validUntilLabel)}</text>
      <image x="512" y="80" width="190" height="190" href="${escapeHtml(qrDataUrl)}" />
      <rect x="498" y="66" width="218" height="218" rx="20" fill="none" stroke="#334155" stroke-width="2" />
    </svg>
  `.trim();
}

export async function generateMemberQRCode(
  memberId: string,
  clubId: string,
  options?: { size?: number },
): Promise<{ qrDataUrl: string; payload: MembershipQRPayload }> {
  const payload = buildPayload(memberId, clubId);
  const qrDataUrl = await QRCode.toDataURL(JSON.stringify(payload), {
    type: "image/png",
    width: options?.size ?? 320,
    margin: 2,
    errorCorrectionLevel: "M",
  });

  return { qrDataUrl, payload };
}

export function validateMembershipQR(qrData: string): MembershipQRValidationResult {
  try {
    const payload = JSON.parse(qrData) as Partial<MembershipQRPayload>;

    if (!payload || typeof payload !== "object") {
      return { valid: false, error: "Invalid QR payload" };
    }

    const { memberId, clubId, issuedAt, expiresAt } = payload;

    if (
      typeof memberId !== "string" ||
      typeof clubId !== "string" ||
      typeof issuedAt !== "string" ||
      typeof expiresAt !== "string"
    ) {
      return { valid: false, error: "Invalid QR payload" };
    }

    const expiryDate = new Date(expiresAt);
    if (Number.isNaN(expiryDate.getTime())) {
      return { valid: false, error: "Invalid expiry date" };
    }

    if (expiryDate.getTime() < Date.now()) {
      return { valid: false, error: "Membership QR code has expired" };
    }

    return { valid: true, memberId, clubId };
  } catch {
    return { valid: false, error: "Unable to parse QR payload" };
  }
}

export async function generateMembershipCard(member: MemberDTO, club: ClubDTO): Promise<MembershipCardData> {
  const memberName = buildMemberName(member);
  const { qrDataUrl, payload } = await generateMemberQRCode(member.id, club.id);
  const validUntil = payload.expiresAt;

  const templateArgs = {
    memberName,
    clubName: club.name,
    memberId: member.id,
    validUntil,
    qrDataUrl,
  };

  return {
    memberName,
    clubName: club.name,
    memberId: member.id,
    clubId: club.id,
    qrDataUrl,
    payload,
    validUntil,
    templateHtml: renderMembershipCardHtml(templateArgs),
    templateSvg: renderMembershipCardSvg(templateArgs),
  };
}
