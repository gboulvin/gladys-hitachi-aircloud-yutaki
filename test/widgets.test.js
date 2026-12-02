import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { UNITS_OVERVIEW_WIDGET, WIDGETS } from '../src/widgets.js';
import { rawUnit, setup } from './helpers.js';

const widget = WIDGETS[UNITS_OVERVIEW_WIDGET];
const get = (gladys, service) => widget.get(gladys, { settings: {}, language: 'en', service });

test('the overview content is valid and its live tiles reference published features', async () => {
  const { gladys, service } = await setup([rawUnit(), rawUnit({ id: 'rac-2', power: 'OFF' })]);
  const content = await get(gladys, service);
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(
    service.discovered().flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 2);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
});

test('the overview explains itself before any unit is known', async () => {
  const { gladys, service } = await setup([]);
  const content = await get(gladys, service);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the refresh button re-reads the cloud and answers in four languages', async () => {
  const { gladys, service } = await setup();
  const message = await widget.action(gladys, { actionKey: 'refresh', params: {}, service });
  assert.deepEqual(Object.keys(message), ['en', 'fr', 'de', 'es']);
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {}, service }));
});
