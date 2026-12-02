// -----------------------------------------------------------------------------
// Service state: the airCloud client, the last known units, the publication of
// their states and the scene events. Everything that talks to the cloud goes
// through here, so handlers (poll, commands, scenes, widgets) share one cache.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { AirCloudClient } from './aircloud.js';
import { MESSAGES } from './messages.js';
import { buildDevice, commandChanges, deviceExternalId, unitStates } from './devices/climate.js';

const logger = createLogger({ name: 'service' });

export const POWER_CHANGED_TRIGGER = 'power_changed';
export const MODE_CHANGED_TRIGGER = 'mode_changed';

// An unchanged state is re-sent every 30 minutes so it stays recently dated.
const HEARTBEAT_MS = 30 * 60 * 1000;
// Gladys' poll ticks drift: a refresh due within the next 30 s runs now.
const POLL_TOLERANCE_MS = 30_000;

export function createService(gladys, { clientFactory = (cfg) => new AirCloudClient(cfg) } = {}) {
  let client = null;
  let units = [];
  let lastRefresh = 0;
  let inFlight = null;

  function configure(config) {
    client = clientFactory({ email: config.email, password: config.password });
    units = [];
    lastRefresh = 0;
  }

  const findUnit = (externalId) =>
    units.find((unit) => deviceExternalId(gladys, unit.id) === externalId);

  async function publishStates(list) {
    const states = list.flatMap((unit) => unitStates(gladys, unit));
    if (states.length > 0) {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    }
  }

  // Scene events on a TRANSITION seen in the cloud snapshot only: a change the
  // integration made itself is stored in the cache first (see `control`), so a
  // scene never loops through its own action.
  async function fireEvents(previous, next) {
    const before = new Map(previous.map((unit) => [unit.id, unit]));
    for (const unit of next) {
      const old = before.get(unit.id);
      if (!old) continue;
      const device = deviceExternalId(gladys, unit.id);
      if (old.power !== unit.power) {
        await gladys.publishSceneEvent(POWER_CHANGED_TRIGGER, {
          device,
          state: unit.power ? 'on' : 'off',
          name: unit.name,
        });
      }
      if (old.mode !== unit.mode) {
        await gladys.publishSceneEvent(MODE_CHANGED_TRIGGER, {
          device,
          mode: unit.mode.toLowerCase(),
          name: unit.name,
        });
      }
    }
  }

  /**
   * Read the cloud unless the cache is younger than `maxAgeMs` (0 = always).
   * Concurrent calls (one poll per device) share a single request.
   */
  async function refresh({ maxAgeMs = 0 } = {}) {
    if (Date.now() - lastRefresh < maxAgeMs - POLL_TOLERANCE_MS && units.length > 0) {
      return units;
    }
    inFlight ??= (async () => {
      try {
        const next = await client.fetchUnits();
        const previous = units;
        units = next;
        lastRefresh = Date.now();
        await publishStates(next);
        await fireEvents(previous, next).catch((err) =>
          logger.error('Scene event publication failed', err),
        );
        return units;
      } finally {
        inFlight = null;
      }
    })();
    return inFlight;
  }

  /** Apply a command, and reflect it right away in the cache and in Gladys. */
  async function control(externalId, changes) {
    const unit = findUnit(externalId);
    if (!unit) throw new Error(MESSAGES.unknownDevice.en);
    await client.sendCommand(unit, changes);
    if (changes.power) unit.power = changes.power === 'ON';
    if (changes.mode) unit.mode = changes.mode;
    if (changes.fanSpeed) unit.fanSpeed = changes.fanSpeed;
    if (changes.iduTemperature !== undefined) unit.targetTemperature = changes.iduTemperature;
    await publishStates([unit]);
    return unit;
  }

  async function setValue(device, feature, value) {
    // The feature id is `<device external_id>:<feature key>`.
    const featureKey = feature.external_id.slice(device.external_id.length + 1);
    return control(device.external_id, commandChanges(featureKey, value));
  }

  return {
    configure,
    refresh,
    control,
    setValue,
    findUnit,
    get units() {
      return units;
    },
    get configured() {
      return Boolean(client?.configured);
    },
    discovered: () => units.map((unit) => buildDevice(gladys, unit)),
  };
}
