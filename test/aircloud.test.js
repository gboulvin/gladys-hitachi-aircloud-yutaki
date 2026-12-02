import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AirCloudClient, buildControlPayload, normalizeUnit, unitKind } from '../src/aircloud.js';
import { buildFrame, parseFrames } from '../src/stomp.js';
import { rawUnit } from './helpers.js';

test('STOMP frames round-trip and heart-beats are ignored', () => {
  const frame = buildFrame('SEND', { a: '1' }, '{"x":1}');
  assert.deepEqual(parseFrames(`\n${frame}`), [
    { command: 'SEND', headers: { a: '1' }, body: '{"x":1}' },
  ]);
  assert.deepEqual(parseFrames('\n'), []);
});

test('normalizeUnit maps the snapshot and survives missing fields', () => {
  const unit = normalizeUnit(rawUnit(), 'fam-1');
  assert.equal(unit.power, true);
  assert.equal(unit.targetTemperature, 22);
  assert.equal(unit.indoorTemperature, 24);
  const bare = normalizeUnit({ id: 7 }, 'fam-1');
  assert.equal(bare.power, false);
  assert.equal(bare.targetTemperature, null);
  assert.equal(bare.name, 'Hitachi 7');
});

test('the control payload applies the changes to the cached state', () => {
  const unit = normalizeUnit(rawUnit(), 'f');
  const payload = buildControlPayload(unit, { power: 'OFF', iduTemperature: 19 });
  assert.equal(payload.power, 'OFF');
  assert.equal(payload.iduTemperature, 19);
  assert.equal(payload.mode, 'COOLING');
  assert.equal(payload.humidity, '0');
});

test('units are told apart by their snapshot fields', () => {
  assert.equal(unitKind(rawUnit()), 'rac');
  assert.equal(unitKind(rawUnit({ boost: 'OFF' })), 'yutampo');
  assert.equal(unitKind(rawUnit({ vendorThingId: 'v', iduIndexPosition: 1 })), 'pac');
});

function fakeFetch(routes, calls = []) {
  return async (url, init) => {
    const path = new URL(url).pathname.slice(1);
    calls.push({ path, init });
    const route = routes[path] ?? routes[`${init.method} ${path}`];
    const { status = 200, body } = typeof route === 'function' ? route(init) : route;
    return { ok: status < 400, status, text: async () => JSON.stringify(body) };
  };
}

test('sign-in uses the e-mail, and a refused sign-in is an auth error without leaking secrets', async () => {
  const calls = [];
  const client = new AirCloudClient({
    email: 'me@example.com',
    password: 'hunter2',
    fetchImpl: fakeFetch(
      { 'iam/auth/sign-in': { status: 401, body: { errorState: 'UNKNOWN_USER' } } },
      calls,
    ),
  });
  await assert.rejects(client.signIn(), (err) => {
    assert.equal(err.code, 'auth');
    assert.ok(!err.message.includes('hunter2'));
    return true;
  });
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    password: 'hunter2',
    email: 'me@example.com',
  });
});

test('a mobile number is sent as mobileNumber, stripped of separators', async () => {
  const calls = [];
  const client = new AirCloudClient({
    email: '+33 6 12-34',
    password: 'p',
    fetchImpl: fakeFetch(
      { 'iam/auth/sign-in': { body: { token: 't', refreshToken: 'r' } } },
      calls,
    ),
  });
  await client.signIn();
  assert.equal(JSON.parse(calls[0].init.body).mobileNumber, '+3361234');
});

test('a missing account is reported as not_configured', async () => {
  await assert.rejects(new AirCloudClient({}).signIn(), { code: 'not_configured' });
});

test('fetchUnits reads the homes, then the units pushed on the STOMP socket', async () => {
  const sent = [];
  class FakeSocket {
    constructor() {
      setImmediate(() => this.onopen());
    }
    send(frame) {
      sent.push(frame);
      const [{ command }] = parseFrames(frame);
      if (command === 'CONNECT') {
        setImmediate(() => this.onmessage({ data: buildFrame('CONNECTED', { 'user-name': 'u' }) }));
      } else if (command === 'SUBSCRIBE') {
        setImmediate(() =>
          this.onmessage({
            data: buildFrame('MESSAGE', {}, JSON.stringify({ data: [rawUnit()] })),
          }),
        );
      }
    }
    close() {}
  }
  const client = new AirCloudClient({
    email: 'a@b.c',
    password: 'p',
    WebSocketImpl: FakeSocket,
    fetchImpl: fakeFetch({
      'iam/auth/sign-in': { body: { token: 't', refreshToken: 'r' } },
      'rac/location-controls/status': { body: [{ familyId: 12 }] },
    }),
  });
  const units = await client.fetchUnits();
  assert.equal(units.length, 1);
  assert.equal(units[0].familyId, '12');
  assert.match(sent[0], /Authorization:Bearer t/);
  assert.match(sent[1], /destination:\/notification\/12\/12/);
});

test('sendCommand targets the unit and refuses on an HTTP error', async () => {
  const calls = [];
  const client = new AirCloudClient({
    email: 'a@b.c',
    password: 'p',
    fetchImpl: fakeFetch(
      {
        'iam/auth/sign-in': { body: { token: 't' } },
        'rac/basic-idu-control/general-control-command-status/rac-1': {
          status: 500,
          body: { message: 'boom' },
        },
      },
      calls,
    ),
  });
  const unit = normalizeUnit(rawUnit(), 'fam-1');
  await assert.rejects(client.sendCommand(unit, { power: 'OFF' }), { code: 'command' });
  assert.equal(calls.at(-1).init.method, 'PUT');
});

test('a 401 triggers one new sign-in and a retry', async () => {
  let attempts = 0;
  const client = new AirCloudClient({
    email: 'a@b.c',
    password: 'p',
    fetchImpl: fakeFetch({
      'iam/auth/sign-in': { body: { token: 't' } },
      'rac/location-controls/status': () => ({
        status: ++attempts === 1 ? 401 : 200,
        body: [{ familyId: 1 }],
      }),
    }),
  });
  assert.deepEqual(await client.getFamilyIds(), ['1']);
  assert.equal(attempts, 2);
});
