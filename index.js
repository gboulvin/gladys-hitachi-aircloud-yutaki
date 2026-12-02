// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration (SDK wiring only): handlers
// are registered BEFORE connect(); the logic lives in src/.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createService } from './src/service.js';
import { MESSAGES, messageForError } from './src/messages.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = createService(gladys);
let config = normalizeConfig();

// Refresh the cloud and tell Gladys whether the account works.
async function syncFromCloud(options) {
  try {
    await service.refresh(options);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error(`airCloud refresh failed: ${err.message}`);
    await gladys.setConnectionStatus(false, messageForError(err)).catch(() => {});
    throw err;
  }
}

async function publishDevices() {
  if (!service.configured) {
    await gladys.setConnectionStatus(false, MESSAGES.notConfigured);
    return;
  }
  await syncFromCloud();
  await gladys.publishDiscoveredDevices(service.discovered());
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await syncFromCloud();
  await gladys.publishDiscoveredDevices(service.discovered());
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await service.setValue(device, feature, value);
});

// Gladys polls every device once a minute; the cloud is read at most once per
// `poll_frequency`, whatever the number of devices.
gladys.onPoll(async () => {
  await syncFromCloud({ maxAgeMs: config.poll_frequency * 1000 });
});

gladys.onAction('test_connection', async () => {
  if (!service.configured) return MESSAGES.notConfigured;
  try {
    const units = await service.refresh();
    return {
      en: `Connected: ${units.length} unit(s) found.`,
      fr: `Connecté : ${units.length} unité(s) trouvée(s).`,
      de: `Verbunden: ${units.length} Gerät(e) gefunden.`,
      es: `Conectado: ${units.length} unidad(es) encontrada(s).`,
    };
  } catch (err) {
    return messageForError(err);
  }
});

for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(gladys, { fields, service }));
}

for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, service }));
  gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, service }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  service.configure(config);
  await publishDevices().catch((err) => logger.error(`Update failed: ${err.message}`));
  refreshWidgets(gladys);
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    service.configure(config);
    await publishDevices().catch((err) => logger.error(`Initial sync failed: ${err.message}`));
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys.setConnectionStatus(false, MESSAGES.initFailed).catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Hitachi airCloud / Yutaki integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
