"use server";

import { createClient } from "@/lib/supabase/server";
import QRCode from "qrcode";
import crypto from "crypto";

export async function generateQRToken(
  memberId: string,
  clubId: string,
  options?: { sessionId?: string; expiresInHours?: number }
) {
  const supabase = await createClient();
  const expiresInHours = options?.expiresInHours || 24;
  
  const iat = new Date();
  const exp = new Date(iat.getTime() + expiresInHours * 60 * 60 * 1000);
  
  const tokenHash = crypto.randomUUID();
  
  const { error } = await supabase.from("qr_tokens").insert({
    member_id: memberId,
    token_hash: tokenHash,
    issued_at: iat.toISOString(),
    expires_at: exp.toISOString(),
  });

  if (error) {
    throw new Error(`Failed to generate QR token: ${error.message}`);
  }

  const payload = {
    tokenHash,
    memberId,
    clubId,
    sessionId: options?.sessionId,
  };

  const qrDataUrl = await QRCode.toDataURL(JSON.stringify(payload));

  return {
    tokenHash,
    qrDataUrl,
    expiresAt: exp,
  };
}

export async function validateQRToken(tokenHash: string) {
  const supabase = await createClient();

  const { data: token, error } = await supabase
    .from("qr_tokens")
    .select("*, members(club_id)")
    .eq("token_hash", tokenHash)
    .single();

  if (error || !token) {
    return { valid: false, error: "Invalid token" };
  }

  if (token.used_at) {
    return { valid: false, error: "Token already used" };
  }

  if (token.expires_at && new Date(token.expires_at) < new Date()) {
    return { valid: false, error: "Token expired" };
  }

  const { error: updateError } = await supabase
    .from("qr_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("id", token.id);

  if (updateError) {
    return { valid: false, error: "Failed to mark token as used" };
  }

  return {
    valid: true,
    memberId: token.member_id,
    clubId: token.members?.club_id,
  };
}
