import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDevice, commandChanges, FEATURE } from '../src/devices/climate.js';
import { normalizeUnit } from '../src/aircloud.js';
import { POWER_CHANGED_TRIGGER, MODE_CHANGED_TRIGGER } from '../src/service.js';
import { rawUnit, setup } from './helpers.js';

test('Gladys accepts the discovery payload, with every column it needs', async () => {
  const gladys = createFakeGladys();
  const device = buildDevice(gladys, normalizeUnit(rawUnit(), 'f'));
  for (const feature of device.features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id} lacks ${key}`);
    }
    assert.ok(feature.min <= feature.max);
  }
  await gladys.publishDiscoveredDevices([device]);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('the external id comes from the cloud id, not from the name', async () => {
  const { gladys, client, service } = await setup();
  const before = service.discovered()[0].external_id;
  client.rawUnits[0].name = 'Renamed';
  await service.refresh();
  assert.equal(service.discovered()[0].external_id, before);
  assert.equal(service.discovered()[0].name, 'Renamed');
  assert.ok(gladys.fake.states.length > 0);
});

test('a refresh publishes the states of every unit', async () => {
  const { gladys } = await setup();
  const values = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id.split(':').at(-1), s.state]),
  );
  assert.deepEqual(values, {
    [FEATURE.POWER]: 1,
    [FEATURE.MODE]: 1,
    [FEATURE.FAN_SPEED]: 2,
    [FEATURE.TARGET_TEMPERATURE]: 22,
    [FEATURE.INDOOR_TEMPERATURE]: 24,
  });
});

test('commands are translated for the cloud and reflected in Gladys', async () => {
  const { gladys, client, service } = await setup();
  const device = service.discovered()[0];
  const feature = (key) => device.features.find((f) => f.external_id.endsWith(`:${key}`));
  await service.setValue(device, feature(FEATURE.TARGET_TEMPERATURE), 40);
  await service.setValue(device, feature(FEATURE.POWER), 0);
  await service.setValue(device, feature(FEATURE.MODE), 2);
  await service.setValue(device, feature(FEATURE.FAN_SPEED), 0);
  assert.deepEqual(
    client.commands.map((c) => c.changes),
    [{ iduTemperature: 30 }, { power: 'OFF' }, { mode: 'HEATING' }, { fanSpeed: 'AUTO' }],
  );
  assert.equal(gladys.fake.states.at(-1).state, 0, 'the fan state is published right away');
  await assert.rejects(service.setValue(device, feature(FEATURE.INDOOR_TEMPERATURE), 1));
  assert.throws(() => commandChanges(FEATURE.MODE, 9));
});

test('a command for an unknown unit fails', async () => {
  const { service } = await setup();
  await assert.rejects(service.control('nope', { power: 'ON' }));
});

test('a change seen in the cloud fires scene events, our own commands do not', async () => {
  const { gladys, client, service } = await setup();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first read is not a change');

  await service.control(service.discovered()[0].external_id, { power: 'OFF' });
  // The cloud now reports what we asked for.
  client.rawUnits[0] = rawUnit({ power: 'OFF' });
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the cache already knew about our command');

  client.rawUnits[0] = rawUnit({ power: 'ON', mode: 'HEATING' });
  await service.refresh();
  const keys = gladys.fake.sceneEvents.map((e) => e.key);
  assert.deepEqual(keys, [POWER_CHANGED_TRIGGER, MODE_CHANGED_TRIGGER]);
  assert.equal(gladys.fake.sceneEvents[0].data.state, 'on');
  assert.equal(gladys.fake.sceneEvents[1].data.mode, 'heating');
});

test('the cache spares the cloud until the refresh interval has passed', async (t) => {
  const { client, service } = await setup();
  let reads = 0;
  const original = client.fetchUnits;
  client.fetchUnits = async () => {
    reads += 1;
    return original();
  };
  await service.refresh({ maxAgeMs: 300_000 });
  assert.equal(reads, 0);
  await Promise.all([service.refresh(), service.refresh()]);
  assert.equal(reads, 1, 'concurrent refreshes share one request');
  t.diagnostic('ok');
});
