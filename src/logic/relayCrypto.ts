// vim: set ts=2 sts=2 sw=2 et:
//
// This file is part of OpenLifter, simple Powerlifting meet software.
// Copyright (C) 2019 The OpenPowerlifting Project.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as
// published by the Free Software Foundation, either version 3 of the
// License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

// Encryption and signatures for the public relay. A public server passes
// messages along, but only people with the right link can read or send them:
// - everyone who follows the meet has the view key, which decrypts the meet;
// - the meet is also signed, so a viewer can't pass off a fake one;
// - referees and each lifter get their own key, so only they can send for
//   their seat or for themselves.
// The keys travel in the part of the link after "#", which browsers never
// send to any server.
//
// Everything uses the browser's own Web Crypto.

const subtle = (): SubtleCrypto => window.crypto.subtle;
// Made when first needed, so loading this file needs neither.
const encoder = { encode: (text: string): Uint8Array => new TextEncoder().encode(text) };
const decoder = { decode: (bytes: BufferSource): string => new TextDecoder().decode(bytes) };

export const toBase64Url = (bytes: Uint8Array): string => {
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const fromBase64Url = (text: string): Uint8Array | null => {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const binary = window.atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch (e) {
    return null;
  }
};

// A random secret: 16 bytes, written as 22 characters.
export const makeSecret = (): string => {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
};

const aesKeys = new Map<string, Promise<CryptoKey>>();
const aesKey = (secret: string): Promise<CryptoKey> => {
  let key = aesKeys.get(secret);
  if (key === undefined) {
    const raw = fromBase64Url(secret);
    if (raw === null || raw.length !== 16) return Promise.reject(new Error("Not a key"));
    key = subtle().importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
    aesKeys.set(secret, key);
  }
  return key;
};

// Encrypts a value. Anyone without the secret can neither read nor change it.
export const seal = async (secret: string, value: unknown): Promise<string> => {
  const iv = new Uint8Array(12);
  window.crypto.getRandomValues(iv);
  const data = await subtle().encrypt(
    { name: "AES-GCM", iv },
    await aesKey(secret),
    encoder.encode(JSON.stringify(value)),
  );
  return toBase64Url(iv) + "." + toBase64Url(new Uint8Array(data));
};

// The value, or null if it wasn't sealed with this secret.
export const unseal = async (secret: string, sealed: string): Promise<unknown | null> => {
  const [ivText, dataText] = sealed.split(".");
  const iv = fromBase64Url(ivText ?? "");
  const data = fromBase64Url(dataText ?? "");
  if (iv === null || data === null || iv.length !== 12) return null;
  try {
    const plain = await subtle().decrypt({ name: "AES-GCM", iv }, await aesKey(secret), data);
    return JSON.parse(decoder.decode(plain));
  } catch (e) {
    return null;
  }
};

// Each lifter's own secret, made from the meet's lifter secret, so the
// scoring computer can work it out again for any lifter.
export const deriveLifterSecret = async (lifterSecret: string, entryId: number): Promise<string> => {
  const raw = fromBase64Url(lifterSecret);
  if (raw === null) throw new Error("Not a key");
  const key = await subtle().importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await subtle().sign("HMAC", key, encoder.encode("lifter:" + entryId));
  return toBase64Url(new Uint8Array(mac).slice(0, 16));
};

// --- Signatures ------------------------------------------------------------

const SIGNING = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGN_WITH = { name: "ECDSA", hash: "SHA-256" } as const;

export type SigningKeys = { privateKey: JsonWebKey; publicKey: string };

export const makeSigningKeys = async (): Promise<SigningKeys> => {
  const pair = (await subtle().generateKey(SIGNING, true, ["sign", "verify"])) as CryptoKeyPair;
  return {
    privateKey: await subtle().exportKey("jwk", pair.privateKey),
    publicKey: toBase64Url(new Uint8Array(await subtle().exportKey("raw", pair.publicKey))),
  };
};

const privateKeys = new Map<string, Promise<CryptoKey>>();
export const sign = async (privateKey: JsonWebKey, text: string): Promise<string> => {
  const id = privateKey.d ?? "";
  let key = privateKeys.get(id);
  if (key === undefined) {
    key = subtle().importKey("jwk", privateKey, SIGNING, false, ["sign"]);
    privateKeys.set(id, key);
  }
  return toBase64Url(new Uint8Array(await subtle().sign(SIGN_WITH, await key, encoder.encode(text))));
};

const publicKeys = new Map<string, Promise<CryptoKey>>();
export const verify = async (publicKey: string, text: string, signature: string): Promise<boolean> => {
  const raw = fromBase64Url(publicKey);
  const sig = fromBase64Url(signature);
  if (raw === null || sig === null) return false;
  let key = publicKeys.get(publicKey);
  if (key === undefined) {
    key = subtle().importKey("raw", raw, SIGNING, false, ["verify"]);
    publicKeys.set(publicKey, key);
  }
  try {
    return await subtle().verify(SIGN_WITH, await key, sig, encoder.encode(text));
  } catch (e) {
    return false;
  }
};
