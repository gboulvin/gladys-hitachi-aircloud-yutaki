// Shared fakes: a cloud client that never touches the network.
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeUnit } from '../src/aircloud.js';
import { createService } from '../src/service.js';

export const rawUnit = (overrides = {}) => ({
  id: 'rac-1',
  name: 'Living room',
  power: 'ON',
  mode: 'COOLING',
  fanSpeed: 'LV2',
  iduTemperature: 22,
  relativeTemperature: 24,
  ...overrides,
});

export function fakeClient(rawUnits) {
  const client = {
    configured: true,
    rawUnits,
    commands: [],
    async fetchUnits() {
      return client.rawUnits.map((raw) => normalizeUnit(raw, 'fam-1'));
    },
    async sendCommand(unit, changes) {
      client.commands.push({ id: unit.id, changes });
    },
  };
  return client;
}

export async function setup(rawUnits = [rawUnit()]) {
  const gladys = createFakeGladys();
  const client = fakeClient(rawUnits);
  const service = createService(gladys, { clientFactory: () => client });
  service.configure({ email: 'a@b.c', password: 'x' });
  await service.refresh();
  return { gladys, client, service };
}
