// -----------------------------------------------------------------------------
// Client of the Hitachi airCloud Home cloud (the service behind the airCloud
// Home / airCloud Go apps). The API is not public: the endpoints below follow
// the community Home Assistant integration svmironov/aircloud_ha and may change
// without notice. Everything network-related is injectable (`fetchImpl`,
// `WebSocketImpl`) so the tests never touch the network.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { buildFrame, parseFrames } from './stomp.js';

const logger = createLogger({ name: 'aircloud' });

export const HOST_API = 'https://api-global-prod.aircloudhome.com/';
export const WSS_URL =
  'wss://notification-global-prod.aircloudhome.com/rac-notifications/websocket';
const USER_AGENT = 'okhttp/4.9.1';

const URN = {
  AUTH: 'iam/auth/sign-in',
  REFRESH: 'iam/auth/refresh-token',
  FAMILIES: 'rac/location-controls/status',
  CONTROL_RAC: 'rac/basic-idu-control/general-control-command-status',
  CONTROL_PAC: 'pac/basic-idu-control/general-control-command-pac-status',
  CONTROL_YUTAMPO: 'rac/yutampo-system-control/system-control-command-status',
};

// The token is refreshed when older than this (the cloud expires it quickly).
const TOKEN_MAX_AGE_MS = 5 * 60 * 1000;
const SNAPSHOT_TIMEOUT_MS = 15_000;

export class AirCloudError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AirCloudError';
    // 'not_configured' | 'auth' | 'network' | 'timeout' | 'command'
    this.code = code;
  }
}

/** Kind of unit, deduced from the fields of its snapshot. */
export function unitKind(raw) {
  if (raw.boost !== undefined || raw.boostTemperature !== undefined) return 'yutampo';
  if (
    raw.vendorThingId !== undefined &&
    (raw.iduIndexPosition ?? raw.indexPosition) !== undefined
  ) {
    return 'pac';
  }
  return 'rac';
}

/** Normalize one device of the cloud snapshot. */
export function normalizeUnit(raw, familyId) {
  const target = Number(raw.iduTemperature);
  const indoor = Number(raw.relativeTemperature);
  return {
    id: String(raw.id),
    familyId: String(familyId),
    name: raw.name ? String(raw.name) : `Hitachi ${raw.id}`,
    kind: unitKind(raw),
    power: String(raw.power).toUpperCase() === 'ON',
    mode: String(raw.mode ?? 'AUTO').toUpperCase(),
    fanSpeed: String(raw.fanSpeed ?? 'AUTO').toUpperCase(),
    targetTemperature: Number.isFinite(target) ? target : null,
    indoorTemperature: Number.isFinite(indoor) && indoor !== 0 ? indoor : null,
    raw,
  };
}

/** Body of the control request: the cached snapshot with the changes applied. */
export function buildControlPayload(unit, changes) {
  const merged = {
    power: unit.power ? 'ON' : 'OFF',
    mode: unit.mode,
    fanSpeed: unit.fanSpeed,
    iduTemperature: unit.targetTemperature,
    ...changes,
  };
  const { raw } = unit;
  if (unit.kind === 'yutampo') {
    return {
      id: unit.id,
      sysType: raw.SysType ?? raw.sysType,
      power: merged.power,
      mode: merged.mode,
      iduTemperature: Math.round(merged.iduTemperature),
      boost: raw.boost,
      boostTemperature: raw.boostTemperature,
    };
  }
  if (unit.kind === 'pac') {
    return {
      id: unit.id,
      buzz: false,
      power: merged.power,
      mode: merged.mode,
      fanSpeed: merged.fanSpeed,
      iduTemperature: merged.iduTemperature,
      sysType: raw.SysType ?? raw.sysType,
      vendorThingId: raw.vendorThingId,
      iduIndexPosition: raw.iduIndexPosition ?? raw.indexPosition,
      ENFS: raw.enableFanSpeed ?? raw.ENFS,
      fanD: raw.fanDirection ?? raw.FanD,
      setTAutoC: raw.setTempDuelCool ?? raw.SetTAutoC,
      setTAutoH: raw.setTempDuelHeat ?? raw.SetTAutoH,
    };
  }
  return {
    power: merged.power,
    mode: merged.mode,
    fanSpeed: merged.fanSpeed,
    fanSwing: raw.fanSwing ?? 'OFF',
    humidity: String(raw.humidity ?? '0'),
    iduTemperature: merged.iduTemperature,
    relativeTemperature: raw.relativeTemperature,
  };
}

export class AirCloudClient {
  constructor({
    email,
    password,
    fetchImpl = globalThis.fetch,
    WebSocketImpl = globalThis.WebSocket,
    now = Date.now,
  } = {}) {
    this.email = email;
    this.password = password;
    this.fetch = fetchImpl;
    this.WebSocket = WebSocketImpl;
    this.now = now;
    this.token = null;
    this.refreshToken = null;
    this.tokenAt = 0;
  }

  get configured() {
    return Boolean(this.email && this.password);
  }

  async #request(method, path, { body, token, headers = {} } = {}) {
    let response;
    try {
      response = await this.fetch(new URL(path, HOST_API), {
        method,
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new AirCloudError('network', `airCloud request failed: ${err.message}`);
    }
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      // Not JSON: keep null, the status code tells enough.
    }
    return { status: response.status, ok: response.ok, json };
  }

  async signIn() {
    if (!this.configured) {
      throw new AirCloudError('not_configured', 'Email and password are required');
    }
    const login = this.email.trim();
    const credentials = login.includes('@')
      ? { password: this.password, email: login }
      : { password: this.password, mobileNumber: login.replace(/[^\d+]/g, '') };
    const { ok, json } = await this.#request('POST', URN.AUTH, { body: credentials });
    if (!ok || typeof json?.token !== 'string' || !json.token) {
      // Never log the credentials, only the error state the cloud reports.
      throw new AirCloudError(
        'auth',
        `Sign-in refused${json?.errorState ? `: ${json.errorState}` : ''}`,
      );
    }
    this.#storeTokens(json);
  }

  #storeTokens(json) {
    this.token = json.token;
    this.refreshToken = json.refreshToken ?? this.refreshToken;
    this.tokenAt = this.now();
  }

  async #ensureToken() {
    if (!this.token) {
      await this.signIn();
    } else if (this.now() - this.tokenAt > TOKEN_MAX_AGE_MS) {
      const { ok, json } = await this.#request('POST', URN.REFRESH, {
        token: this.refreshToken,
        headers: { isRefreshToken: 'true' },
      });
      if (ok && typeof json?.token === 'string' && json.token) {
        this.#storeTokens(json);
      } else {
        await this.signIn();
      }
    }
    return this.token;
  }

  /** Authenticated request; one full sign-in and retry on 401/403. */
  async #authed(method, path, body) {
    let result = await this.#request(method, path, { body, token: await this.#ensureToken() });
    if (result.status === 401 || result.status === 403) {
      this.token = null;
      result = await this.#request(method, path, { body, token: await this.#ensureToken() });
    }
    return result;
  }

  async getFamilyIds() {
    const { ok, json } = await this.#authed('GET', URN.FAMILIES);
    if (!ok || !Array.isArray(json)) {
      throw new AirCloudError('network', 'airCloud did not return the list of homes');
    }
    return json.map((entry) => String(entry.familyId)).filter(Boolean);
  }

  /** Read the units of one home: the cloud pushes them on a STOMP socket. */
  async #snapshot(familyId) {
    const token = await this.#ensureToken();
    return new Promise((resolve, reject) => {
      const ws = new this.WebSocket(WSS_URL);
      const timer = setTimeout(
        () => finish(new AirCloudError('timeout', 'airCloud socket timeout')),
        SNAPSHOT_TIMEOUT_MS,
      );
      let done = false;
      function finish(err, data) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try {
          ws.close();
        } catch {
          // already closed
        }
        if (err) reject(err);
        else resolve(data);
      }
      ws.onopen = () => {
        ws.send(
          buildFrame('CONNECT', {
            'accept-version': '1.1,1.2',
            'heart-beat': '10000,10000',
            Authorization: `Bearer ${token}`,
          }),
        );
      };
      ws.onerror = () => finish(new AirCloudError('network', 'airCloud socket error'));
      ws.onclose = () => finish(new AirCloudError('network', 'airCloud socket closed'));
      ws.onmessage = (event) => {
        for (const frame of parseFrames(event.data)) {
          if (frame.command === 'CONNECTED') {
            ws.send(
              buildFrame('SUBSCRIBE', {
                id: 'sub-0',
                destination: `/notification/${familyId}/${familyId}`,
                ack: 'auto',
              }),
            );
          } else if (frame.command === 'ERROR') {
            finish(new AirCloudError('auth', 'airCloud socket refused the token'));
          } else if (frame.command === 'MESSAGE') {
            try {
              const payload = JSON.parse(frame.body);
              if (Array.isArray(payload.data)) finish(null, payload.data);
            } catch {
              logger.debug('Ignoring a notification that is not JSON');
            }
          }
        }
      };
    });
  }

  /** All the units of all the homes of the account, normalized. */
  async fetchUnits() {
    const units = [];
    for (const familyId of await this.getFamilyIds()) {
      for (const raw of await this.#snapshot(familyId)) {
        if (raw?.id !== undefined) units.push(normalizeUnit(raw, familyId));
      }
    }
    return units;
  }

  /** Apply `changes` ({ power, mode, fanSpeed, iduTemperature }) to a unit. */
  async sendCommand(unit, changes) {
    const urn = { rac: URN.CONTROL_RAC, pac: URN.CONTROL_PAC, yutampo: URN.CONTROL_YUTAMPO }[
      unit.kind
    ];
    const path = `${urn}/${encodeURIComponent(unit.id)}?familyId=${encodeURIComponent(unit.familyId)}`;
    const { ok, status, json } = await this.#authed(
      'PUT',
      path,
      buildControlPayload(unit, changes),
    );
    if (!ok) {
      throw new AirCloudError(
        'command',
        `airCloud refused the command (HTTP ${status}${json?.message ? `: ${json.message}` : ''})`,
      );
    }
  }
}
