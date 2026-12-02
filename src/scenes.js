// Scene actions: operations a scene author places in a scene. Each handler is
// keyed by the manifest `scene_actions` key and returns the declared outputs.
// Never fire a scene event as a consequence of an action (the service stores
// the new state in its cache first, so no event loop).

import { createLogger } from '@gladysassistant/integration-sdk';
import { clampTemperature } from './devices/climate.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_power(gladys, { fields, service }) {
    logger.info(`Scene action set_power <- ${fields.device} ${fields.power}`);
    await service.control(fields.device, { power: fields.power === 'on' ? 'ON' : 'OFF' });
    return { power: fields.power };
  },

  async set_temperature(gladys, { fields, service }) {
    logger.info(`Scene action set_temperature <- ${fields.device}`);
    const temperature = clampTemperature(fields.temperature);
    await service.control(fields.device, { iduTemperature: temperature });
    return { temperature };
  },

  async refresh_units(gladys, { service }) {
    const units = await service.refresh();
    return { units: units.length };
  },
};
