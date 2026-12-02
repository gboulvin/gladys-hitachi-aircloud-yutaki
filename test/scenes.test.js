import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { setup } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declaredOutputs = (key) =>
  manifest.scene_actions.find((a) => a.key === key).outputs.map((o) => o.key);

test('set_power turns the unit off and returns the declared output', async () => {
  const { gladys, client, service } = await setup();
  const device = service.discovered()[0].external_id;
  const out = await SCENE_ACTIONS.set_power(gladys, { fields: { device, power: 'off' }, service });
  assert.deepEqual(client.commands[0].changes, { power: 'OFF' });
  assert.deepEqual(Object.keys(out), declaredOutputs('set_power'));
  assert.equal(gladys.fake.sceneEvents.length, 0, 'an action never fires an event');
});

test('set_temperature clamps to the supported range', async () => {
  const { gladys, client, service } = await setup();
  const device = service.discovered()[0].external_id;
  const out = await SCENE_ACTIONS.set_temperature(gladys, {
    fields: { device, temperature: 5 },
    service,
  });
  assert.equal(out.temperature, 16);
  assert.deepEqual(client.commands[0].changes, { iduTemperature: 16 });
  assert.deepEqual(Object.keys(out), declaredOutputs('set_temperature'));
});

test('refresh_units returns the number of units', async () => {
  const { gladys, service } = await setup();
  assert.deepEqual(await SCENE_ACTIONS.refresh_units(gladys, { service }), { units: 1 });
});

test('a scene action on an unknown unit fails', async () => {
  const { gladys, service } = await setup();
  await assert.rejects(
    SCENE_ACTIONS.set_power(gladys, { fields: { device: 'x', power: 'on' }, service }),
  );
});
