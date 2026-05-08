import { ENV } from './_core/env';

// * ?¤í† ë¦¬ì? ?¤ì •???´ëŠ” ?€??
type StorageConfig = { baseUrl: string; apiKey: string };

// * ?˜ê²½ ë³€?˜ì—???¤í† ë¦¬ì? API URLê³??¤ë? ê°€?¸ì˜¤???¨ìˆ˜
function getStorageConfig(): StorageConfig {
  const baseUrl = ENV.forgeApiUrl;
  const apiKey = ENV.forgeApiKey;

  if (!baseUrl || !apiKey) {
    throw new Error(
      "?¤í† ë¦¬ì? ?„ë¡???•ë³´ê°€ ?„ë½?˜ì—ˆ?µë‹ˆ?? BUILT_IN_FORGE_API_URL ë°?BUILT_IN_FORGE_API_KEYë¥??¤ì •?˜ì„¸??"
    );
  }

  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey };
}

// * ?Œì¼ ?…ë¡œ?œë? ?„í•œ API URL???ì„±?˜ëŠ” ?¨ìˆ˜
function buildUploadUrl(baseUrl: string, relKey: string): URL {
  const url = new URL("v1/storage/upload", ensureTrailingSlash(baseUrl));
  url.searchParams.set("path", normalizeKey(relKey));
  return url;
}

// * ?Œì¼ ?¤ìš´ë¡œë“œ(?‘ê·¼)ë¥??„í•œ URL??ê°€?¸ì˜¤??ë¹„ë™ê¸??¨ìˆ˜
async function buildDownloadUrl(
  baseUrl: string,
  relKey: string,
  apiKey: string
): Promise<string> {
  const downloadApiUrl = new URL(
    "v1/storage/downloadUrl",
    ensureTrailingSlash(baseUrl)
  );
  downloadApiUrl.searchParams.set("path", normalizeKey(relKey));
  const response = await fetch(downloadApiUrl, {
    method: "GET",
    headers: buildAuthHeaders(apiKey),
  });
  return (await response.json()).url;
}

// * URL ?ì— ?¬ë˜??/)ê°€ ?ˆëŠ”ì§€ ?•ì¸?˜ê³  ë¶™ì—¬ì£¼ëŠ” ?¬í¼ ?¨ìˆ˜
function ensureTrailingSlash(value: string): string {
  return value.endsWith("/") ? value : `${value}/`;
}

// * ê²½ë¡œ ?ì— ë¶™ì? ?¬ë˜?œë? ?œê±°?˜ì—¬ ?•ê·œ?”í•˜???¨ìˆ˜
function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

// * ?°ì´?°ë? FormData ?•ì‹?¼ë¡œ ë³€?˜í•˜???¨ìˆ˜ (?…ë¡œ?œìš©)
function toFormData(
  data: Buffer | Uint8Array | string,
  contentType: string,
  fileName: string
): FormData {
  const blob =
    typeof data === "string"
      ? new Blob([data], { type: contentType })
      : new Blob([data as any], { type: contentType });
  const form = new FormData();
  form.append("file", blob, fileName || "file");
  return form;
}

// * ?¸ì¦???„í•œ Authorization ?¤ë”ë¥??ì„±?˜ëŠ” ?¨ìˆ˜
function buildAuthHeaders(apiKey: string): HeadersInit {
  return { Authorization: `Bearer ${apiKey}` };
}

// * [?Œì¼ ?…ë¡œ???¨ìˆ˜]
// * ì§€?•ëœ ê²½ë¡œ(relKey)???°ì´?°ë? ?…ë¡œ?œí•˜ê³??‘ê·¼ ê°€?¥í•œ URL??ë°˜í™˜?©ë‹ˆ??
export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const { baseUrl, apiKey } = getStorageConfig();
  const key = normalizeKey(relKey);
  const uploadUrl = buildUploadUrl(baseUrl, key);
  const formData = toFormData(data, contentType, key.split("/").pop() ?? key);
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: buildAuthHeaders(apiKey),
    body: formData,
  });

  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(
      `?¤í† ë¦¬ì? ?…ë¡œ???¤íŒ¨ (${response.status} ${response.statusText}): ${message}`
    );
  }
  const url = (await response.json()).url;
  return { key, url };
}

// * [?Œì¼ ?•ë³´ ì¡°íšŒ ?¨ìˆ˜]
// * ì§€?•ëœ ê²½ë¡œ???Œì¼???‘ê·¼?????ˆëŠ” ?•ë³´ë¥?ê°€?¸ì˜µ?ˆë‹¤.
export async function storageGet(relKey: string): Promise<{ key: string; url: string; }> {
  const { baseUrl, apiKey } = getStorageConfig();
  const key = normalizeKey(relKey);
  return {
    key,
    url: await buildDownloadUrl(baseUrl, key, apiKey),
  };
}

