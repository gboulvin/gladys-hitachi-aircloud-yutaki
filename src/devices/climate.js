// -----------------------------------------------------------------------------
// Device type: air conditioner / heat pump (one Gladys device per airCloud
// unit). The external id is built from the unit id given by the cloud, never
// from its name (the user can rename it in the app).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'climate';

export const FEATURE = {
  POWER: 'power',
  MODE: 'mode',
  TARGET_TEMPERATURE: 'target-temperature',
  FAN_SPEED: 'fan-speed',
  INDOOR_TEMPERATURE: 'indoor-temperature',
};

// Gladys air-conditioning mode values <-> airCloud modes.
export const MODES = { AUTO: 0, COOLING: 1, HEATING: 2, DRY: 3, FAN: 4 };
// Fan speed: 0 is automatic, 1 to 5 the levels LV1 to LV5.
export const FAN_SPEED_MAX = 5;
export const TARGET_TEMPERATURE_RANGE = { min: 16, max: 30 };

export const modeToValue = (mode) => MODES[mode] ?? MODES.AUTO;
export const valueToMode = (value) =>
  Object.keys(MODES).find((key) => MODES[key] === Number(value)) ?? null;
export const fanSpeedToValue = (speed) => {
  const match = /^LV(\d)$/.exec(speed);
  return match ? Number(match[1]) : 0;
};
export const valueToFanSpeed = (value) => (Number(value) >= 1 ? `LV${Math.round(value)}` : 'AUTO');

export function featureIds(gladys, unitId) {
  return gladys.externalIds(DEVICE_TYPE, unitId);
}

export function deviceExternalId(gladys, unitId) {
  return featureIds(gladys, unitId).device;
}

/** Discovery payload of one unit. */
export function buildDevice(gladys, unit) {
  const ids = featureIds(gladys, unit.id);
  const AC = DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING;
  const common = { read_only: false, has_feedback: true, keep_history: true };
  return {
    name: unit.name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        ...common,
        name: 'Power',
        external_id: ids.feature(FEATURE.POWER),
        category: AC,
        type: DEVICE_FEATURE_TYPES.AIR_CONDITIONING.BINARY,
        min: 0,
        max: 1,
      },
      {
        ...common,
        name: 'Mode',
        external_id: ids.feature(FEATURE.MODE),
        category: AC,
        type: DEVICE_FEATURE_TYPES.AIR_CONDITIONING.MODE,
        min: 0,
        max: 4,
      },
      {
        ...common,
        name: 'Target temperature',
        external_id: ids.feature(FEATURE.TARGET_TEMPERATURE),
        category: AC,
        type: DEVICE_FEATURE_TYPES.AIR_CONDITIONING.TARGET_TEMPERATURE,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        ...TARGET_TEMPERATURE_RANGE,
      },
      {
        ...common,
        name: 'Fan speed',
        external_id: ids.feature(FEATURE.FAN_SPEED),
        category: AC,
        type: DEVICE_FEATURE_TYPES.AIR_CONDITIONING.FAN_SPEED,
        min: 0,
        max: FAN_SPEED_MAX,
      },
      {
        name: 'Indoor temperature',
        external_id: ids.feature(FEATURE.INDOOR_TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: -30,
        max: 60,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/** The states Gladys should hold for a unit (null values are left out). */
export function unitStates(gladys, unit) {
  const ids = featureIds(gladys, unit.id);
  const states = [
    { id: FEATURE.POWER, state: unit.power ? 1 : 0 },
    { id: FEATURE.MODE, state: modeToValue(unit.mode) },
    { id: FEATURE.FAN_SPEED, state: fanSpeedToValue(unit.fanSpeed) },
    { id: FEATURE.TARGET_TEMPERATURE, state: unit.targetTemperature },
    { id: FEATURE.INDOOR_TEMPERATURE, state: unit.indoorTemperature },
  ];
  return states
    .filter(({ state }) => state !== null)
    .map(({ id, state }) => ({ device_feature_external_id: ids.feature(id), state }));
}

/** Translate a Gladys command (feature + value) into cloud changes. */
export function commandChanges(featureKey, value) {
  switch (featureKey) {
    case FEATURE.POWER:
      return { power: Number(value) === 1 ? 'ON' : 'OFF' };
    case FEATURE.MODE: {
      const mode = valueToMode(value);
      if (!mode) throw new Error(`Unknown mode ${value}`);
      return { mode };
    }
    case FEATURE.FAN_SPEED:
      return { fanSpeed: valueToFanSpeed(value) };
    case FEATURE.TARGET_TEMPERATURE:
      return { iduTemperature: clampTemperature(value) };
    default:
      throw new Error(`Feature ${featureKey} is read-only`);
  }
}

export function clampTemperature(value) {
  const { min, max } = TARGET_TEMPERATURE_RANGE;
  return Math.min(max, Math.max(min, Math.round(Number(value))));
}
