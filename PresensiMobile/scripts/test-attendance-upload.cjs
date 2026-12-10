/* global __dirname */
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
function loadTs(file, imports = {}, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, {
    module, exports: module.exports, Blob, Error, Uint8Array, TextEncoder,
    AbortController, URL, process, setTimeout, clearTimeout,
    require: name => {
      assert.ok(name in imports, `Unexpected import: ${name}`);
      return imports[name];
    },
    ...globals,
  }, { filename: file });
  return module.exports;
}

// Exercise the installed Expo serializer that runs on Android, rather than Node's FormData.
const { installFormDataPatch } = loadTs('node_modules/expo/src/winter/FormData.ts');
class NativeFormData { constructor() { this._parts = []; } }
const FormData = installFormDataPatch(NativeFormData);
const { convertFormDataAsync } = loadTs('node_modules/expo/src/winter/fetch/convertFormData.ts', {
  '../../utils/blobUtils': { blobToArrayBufferAsync: blob => blob.arrayBuffer() },
});
const jpeg = new Uint8Array([255, 216, 255, 224, 74, 80, 69, 71, 255, 217]);
class NativeFile {
  constructor(uri) { this.uri = uri; }
  exists = true;
  size = jpeg.length;
  name = 'camera-selfie.jpg';
  type = 'image/jpeg';
  async bytes() { return jpeg; }
}
const evidence = {
  uri: 'file:///cache/camera-selfie.jpg', latitude: -6.2, longitude: 106.8,
  accuracy: 10, capturedAt: '2026-12-08T01:12:00.000Z', mocked: false,
};
function uploader(platform = 'android', File = NativeFile, fetch = () => { throw new Error('Unexpected fetch'); }) {
  return loadTs('src/lib/attendance-form.ts', {
    'expo-file-system': { File }, 'expo/fetch': { fetch }, 'react-native': { Platform: { OS: platform } },
  }, { FormData });
}
function client(fetch, globals = {}, allowHttpApi = true) {
  return loadTs('src/lib/api.ts', {
    'expo/fetch': { fetch }, 'expo-constants': { expoConfig: { extra: { allowHttpApi } } },
  }, { FormData, ...globals });
}

test('reproduces rejection of the old React Native URI descriptor by Expo', async () => {
  const form = new FormData();
  form.append('selfie', { uri: evidence.uri, name: 'selfie.jpg', type: 'image/jpeg' });
  await assert.rejects(convertFormDataAsync(form), /Unsupported FormDataPart implementation/);
});

test('uploads native selfie bytes and GPS through Expo with bearer authentication', async () => {
  const form = await uploader().createAttendanceForm(evidence);
  let calls = 0;
  const api = client(async (url, options) => {
    calls++;
    assert.ok(url.endsWith('/attendances/check-in'));
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.equal(options.headers['Content-Type'], undefined); // Expo sets the multipart boundary.
    const { body } = await convertFormDataAsync(options.body, 'test-boundary');
    const multipart = Buffer.from(body);
    assert.ok(multipart.includes(Buffer.from(jpeg)));
    const text = multipart.toString('latin1');
    assert.match(text, /name="selfie"; filename="camera-selfie.jpg"/);
    assert.match(text, /content-type: image\/jpeg/);
    for (const [name, value] of Object.entries({ work_mode: 'wfo', latitude: '-6.2', longitude: '106.8', accuracy: '10', captured_at: evidence.capturedAt, mocked: '0' })) {
      assert.ok(text.includes(`name="${name}"\r\n\r\n${value}\r\n`));
    }
    return Response.json({ data: { id: 123 } }, { status: 201 });
  });
  api.setApiToken('test-token');
  assert.equal((await api.api('/attendances/check-in', { method: 'POST', form })).data.id, 123);
  assert.equal(calls, 1);
});

test('keeps web camera Blob uploads working', async () => {
  const { createAttendanceForm } = uploader('web', class { constructor() { throw new Error('Native file used on web'); } },
    async uri => { assert.equal(uri, evidence.uri); return new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg' } }); });
  const { body } = await convertFormDataAsync(await createAttendanceForm(evidence));
  assert.ok(Buffer.from(body).includes(Buffer.from(jpeg)));
});

for (const platform of ['android', 'web']) {
  for (const workMode of ['wfo', 'wfh', 'wfa']) {
    test(`sends the selected ${workMode} mode with selfie evidence on ${platform}`, async () => {
      const { createAttendanceForm } = uploader(platform, NativeFile, async () => new Response(jpeg));
      const { body } = await convertFormDataAsync(await createAttendanceForm({ ...evidence, workMode }));
      const multipart = Buffer.from(body);
      assert.ok(multipart.includes(Buffer.from(jpeg)));
      assert.ok(multipart.toString('latin1').includes(`name="work_mode"\r\n\r\n${workMode}\r\n`));
    });
  }
}

test('reports a missing selfie before starting an API request', async () => {
  const { createAttendanceForm } = uploader('android', class extends NativeFile { exists = false; });
  await assert.rejects(createAttendanceForm(evidence), /File selfie tidak dapat dibaca/);
});

test('rejects selfies over the API upload limit before transmission', async () => {
  const { createAttendanceForm } = uploader('android', class extends NativeFile { size = 5 * 1024 * 1024 + 1; });
  await assert.rejects(createAttendanceForm(evidence), /melebihi 5 MB/);
});

test('preserves API validation messages rather than reporting connection failures', async () => {
  const { api, ApiError } = client(async () => Response.json({ errors: { latitude: ['Lokasi di luar radius kantor.'] } }, { status: 422 }));
  await assert.rejects(api('/attendances/check-in', { method: 'POST', form: new FormData() }),
    error => error instanceof ApiError && error.status === 422 && error.message === 'Lokasi di luar radius kantor.');
});

test('distinguishes a selfie serialization failure from a connection failure', async () => {
  const { api } = client(async () => { throw new Error('Unsupported FormDataPart implementation'); });
  await assert.rejects(api('/attendances/check-in', { method: 'POST', form: new FormData() }), /Selfie gagal dikirim/);
});

test('asks users to check history after an upload timeout and does not retry', async () => {
  let expire, calls = 0;
  const { api } = client(async (_url, options) => {
    calls++;
    expire();
    assert.equal(options.signal.aborted, true);
    throw new Error('Aborted');
  }, { setTimeout: (callback, ms) => { assert.equal(ms, 45000); expire = callback; return 1; }, clearTimeout: () => {} });
  await assert.rejects(api('/attendances/check-out', { method: 'POST', form: new FormData() }), /Periksa Riwayat/);
  assert.equal(calls, 1);
});

test('still reports genuine connection failures clearly', async () => {
  const { api } = client(async () => { throw new TypeError('Network request failed'); });
  await assert.rejects(api('/dashboard'), /Server tidak dapat dihubungi/);
});

for (const [label, body] of [
  ['PHP upload notice', '<br /><b>Notice</b>: PHP Request Startup: file created in the system temporary directory'],
  ['empty body', ''],
  ['JSON null', 'null'],
]) {
  test(`rejects a successful HTTP response containing ${label} before reading data`, async () => {
    const { api, ApiError } = client(async () => new Response(body, { status: 200 }));
    await assert.rejects(api('/attendances/check-in', { method: 'POST', form: new FormData() }),
      error => error instanceof ApiError && /Respons server tidak valid/.test(error.message) && /Riwayat/.test(error.message));
  });
}

test('keeps an empty 204 logout response valid', async () => {
  const { api } = client(async () => new Response(null, { status: 204 }));
  assert.equal(await api('/auth/logout', { method: 'POST' }), null);
});

test('normalizes API addresses pasted on the login screen', () => {
  const { normalizeApiUrl } = client(() => {});
  for (const value of [' http://192.168.1.10:8000 ', 'http://192.168.1.10:8000/api/', 'http://192.168.1.10:8000/api/v1///']) {
    assert.equal(normalizeApiUrl(value), 'http://192.168.1.10:8000/api/v1');
  }
  assert.equal(normalizeApiUrl('https://example.com/presensi/'), 'https://example.com/presensi/api/v1');
  for (const value of ['', '192.168.1.10:8000', 'file:///api', 'https://user:password@example.com', 'https://example.com?token=secret', 'https://example.com#login']) {
    assert.throws(() => normalizeApiUrl(value));
  }
});

test('rejects HTTP API overrides in production builds', () => {
  const { normalizeApiUrl } = client(() => {}, {}, false);
  assert.throws(() => normalizeApiUrl('http://192.168.1.10:8000'), /HTTPS/);
  assert.equal(normalizeApiUrl('https://example.com'), 'https://example.com/api/v1');
});

test('changing servers never forwards the previous bearer token', async () => {
  const api = client(async (url, options) => {
    assert.equal(url, 'https://new.example.com/api/v1/auth/login');
    assert.equal(options.headers.Authorization, undefined);
    return Response.json({ token: 'new-token' });
  });
  api.setApiToken('old-token');
  api.setApiUrl('https://new.example.com');
  await api.api('/auth/login', { method: 'POST', body: { email: 'employee@example.com', password: 'password' } });
});

function authSession(fetch, savedUrl = null, savedToken = null) {
  const api = client(fetch);
  const storage = { url: savedUrl, token: savedToken };
  const states = [];
  const context = loadTs('src/context/auth-context.tsx', {
    react: {
      createContext: () => ({ Provider: 'provider' }), useCallback: fn => fn, useEffect: () => {},
      useState: initial => { const index = states.push(initial) - 1; return [initial, value => { states[index] = value; }]; },
    },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }) },
    'react-native': { Platform: { OS: 'android' } },
    '@/lib/api': api,
    '@/lib/token-storage': { readToken: async () => storage.token, saveToken: async value => { storage.token = value; } },
    '@/lib/api-url-storage': { readApiUrl: async () => storage.url, saveApiUrl: async value => { storage.url = value; } },
  }).AuthProvider({ children: null }).props.value;
  return { context, api, storage, states };
}

test('restores the saved API before sending a stored session token', async () => {
  const session = authSession(async (url, options) => {
    assert.equal(url, 'https://saved.example.com/api/v1/me');
    assert.equal(options.headers.Authorization, 'Bearer saved-token');
    return Response.json({ data: { id: 42 } });
  }, 'https://saved.example.com/api/v1', 'saved-token');
  await session.context.restore();
  assert.equal(session.states[0].id, 42);
});

test('saves the selected API and uses it for login and subsequent requests', async () => {
  const session = authSession(async (url, options) => {
    if (url.endsWith('/auth/login')) {
      assert.equal(url, 'http://192.168.1.20:8000/api/v1/auth/login');
      assert.equal(options.headers.Authorization, undefined);
      return Response.json({ token: 'new-token', user: { id: 42 } });
    }
    assert.equal(url, 'http://192.168.1.20:8000/api/v1/dashboard');
    assert.equal(options.headers.Authorization, 'Bearer new-token');
    return Response.json({ data: {} });
  }, null, 'old-token');
  session.api.setApiToken('old-token');
  await session.context.signIn('employee@example.com', 'password', 'http://192.168.1.20:8000');
  assert.equal(session.storage.url, 'http://192.168.1.20:8000/api/v1');
  assert.equal(session.storage.token, 'new-token');
  await session.api.api('/dashboard');
});

test('allows returning to login after an offline session restore without contacting the old server', async () => {
  let calls = 0;
  const session = authSession(async () => { calls++; throw new TypeError('Network request failed'); }, 'http://192.168.1.10:8000/api/v1', 'old-token');
  await session.context.restore();
  assert.match(session.states[2], /192\.168\.1\.10/);
  await session.context.changeServer();
  assert.equal(calls, 1);
  assert.equal(session.storage.token, null);
  assert.equal(session.storage.url, 'http://192.168.1.10:8000/api/v1');
  assert.equal(session.states[0], null);
  assert.equal(session.states[2], '');
});

for (const platform of ['android', 'web']) {
  test(`remembers the API URL across app restarts on ${platform}`, async () => {
    const values = new Map();
    const imports = {
      'react-native': { Platform: { OS: platform } },
      'expo-secure-store': { getItemAsync: async key => values.get(key) ?? null, setItemAsync: async (key, value) => { values.set(key, value); } },
    };
    const globals = { window: { localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) } } };
    const first = loadTs('src/lib/api-url-storage.ts', imports, globals);
    await first.saveApiUrl('https://example.com/api/v1');
    const restarted = loadTs('src/lib/api-url-storage.ts', imports, globals);
    assert.equal(await restarted.readApiUrl(), 'https://example.com/api/v1');
  });
}

test('permits editable local HTTP servers in development even when the default API uses HTTPS', () => {
  const configure = loadTs('app.config.ts', {}, { process: { env: { EXPO_PUBLIC_API_URL: 'https://example.com/api/v1' } } }).default;
  const config = configure({ config: { extra: { eas: { projectId: 'existing-project' } } } });
  assert.equal(config.extra.allowHttpApi, true);
  assert.equal(config.extra.eas.projectId, 'existing-project');
  assert.equal(config.plugins.find(plugin => plugin[0] === 'expo-build-properties')[1].android.usesCleartextTraffic, true);
});

test('keeps production app configuration HTTPS-only', () => {
  const configure = loadTs('app.config.ts', {}, { process: { env: { EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_API_URL: 'https://example.com/api/v1' } } }).default;
  const config = configure({ config: {} });
  assert.equal(config.extra.allowHttpApi, false);
  assert.equal(config.plugins.find(plugin => plugin[0] === 'expo-build-properties')[1].android.usesCleartextTraffic, false);
});

const calendar = loadTs('src/lib/calendar-dates.ts');

test('calendar keeps leap days and uses Monday columns across year boundaries', () => {
  const dates = [...calendar.calendarCells('2028-02-01')];
  assert.equal(dates[0], null); // February 1, 2028 is a Tuesday.
  assert.equal(dates[1], '2028-02-01');
  assert.equal(dates.filter(Boolean).length, 29);
  assert.ok(dates.includes('2028-02-29'));
  assert.equal(calendar.shiftCalendarMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(calendar.shiftCalendarMonth('2027-01-31', -1), '2026-12-01');
  assert.equal(calendar.calendarLabel('2028-02-29'), '29 Februari 2028');
});

test('request calendar respects the minimum date office workdays and configured holidays', () => {
  const limits = { min: '2026-12-09', workDays: [1, 2, 3, 4, 5], holidays: ['2026-12-10'] };
  for (const date of ['2026-12-08', '2026-12-10', '2026-12-12', '2026-12-13']) assert.equal(calendar.canSelectDate(date, limits), false);
  assert.equal(calendar.canSelectDate('2026-12-09', limits), true);
  assert.equal(calendar.canSelectDate('2026-12-11', limits), true);
  assert.equal(calendar.canSelectDate('2026-12-12', { workDays: [6] }), true);
  assert.equal(calendar.canSelectDate('2101-01-01'), false);
});

function componentHarness(file, imports, props, exportName = 'DatePicker') {
  const states = [];
  let cursor = 0;
  const component = loadTs(file, {
    react: { useState: initial => {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
      return [states[index], next => { states[index] = typeof next === 'function' ? next(states[index]) : next; }];
    } },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' },
    ...imports,
  })[exportName];
  return () => { cursor = 0; return component(props); };
}
function elements(tree, predicate) {
  if (!tree) return [];
  if (Array.isArray(tree)) return tree.flatMap(item => elements(item, predicate));
  if (typeof tree !== 'object') return [];
  return [...(predicate(tree) ? [tree] : []), ...elements(tree.props?.children, predicate)];
}
function mobilePicker(props) {
  return componentHarness('src/components/date-picker.tsx', {
    'react-native': { Pressable: 'Pressable', View: 'View' },
    '@/constants/attendance': { dateKey: () => '2026-12-09', palette: {} },
    './attendance-ui': { Button: 'Button', Dialog: 'Dialog', Icon: 'Icon', Txt: 'Txt', s: {} },
    '@/lib/calendar-dates': calendar,
  }, props);
}

test('mobile date selection opens a calendar and returns the exact API date while cancel preserves the value', () => {
  const changes = [];
  const render = mobilePicker({ value: '2026-12-09', label: 'Tanggal pengajuan', min: '2026-12-09', workDays: [1, 2, 3, 4, 5], onChange: date => changes.push(date) });
  elements(render(), node => node.type === 'Pressable')[0].props.onPress();
  let tree = render();
  assert.equal(elements(tree, node => node.type === 'Dialog')[0].props.visible, true);
  const before = elements(tree, node => node.props?.accessibilityLabel === '8 Desember 2026')[0];
  assert.equal(before.props.disabled, true);
  elements(tree, node => node.props?.accessibilityLabel === '11 Desember 2026')[0].props.onPress();
  assert.deepEqual(changes, ['2026-12-11']);
  assert.equal(elements(render(), node => node.type === 'Dialog')[0].props.visible, false);
  elements(render(), node => node.type === 'Pressable')[0].props.onPress();
  tree = render();
  elements(tree, node => node.type === 'Dialog')[0].props.onClose();
  assert.deepEqual(changes, ['2026-12-11']);
});

test('mobile month filter selects a month across years without requiring typed input', () => {
  const changes = [];
  const render = mobilePicker({ value: '2026-12', label: 'Bulan riwayat', monthOnly: true, onChange: month => changes.push(month) });
  elements(render(), node => node.type === 'Pressable')[0].props.onPress();
  elements(render(), node => node.props?.accessibilityLabel === 'Tahun berikutnya')[0].props.onPress();
  elements(render(), node => node.props?.accessibilityLabel === 'Januari 2027')[0].props.onPress();
  assert.deepEqual(changes, ['2027-01']);
});

test('mobile empty date fields render and disabled fields cannot open their calendar', () => {
  const render = mobilePicker({ value: '', label: 'Tanggal', disabled: true, onChange: () => assert.fail('Changed disabled date') });
  const field = elements(render(), node => node.type === 'Pressable')[0];
  assert.equal(field.props.disabled, true);
  assert.equal(elements(render(), node => node.type === 'Dialog')[0].props.visible, false);
});

async function webPicker(props, exportName = 'default') {
  const { pathToFileURL } = require('node:url');
  const dates = await import(pathToFileURL(path.join(root, '../resources/js/lib/holiday-calendar.js')).href);
  return { dates, render: componentHarness('../resources/js/Components/DatePicker.jsx', {
    '@daypicker/react': { DayPicker: 'DayPicker' }, '@daypicker/react/locale': { id: {} },
    'lucide-react': { CalendarDays: 'CalendarDays' }, '@/Components/metronic/button': { Button: 'Button' },
    '@/Components/ui/popover': { Popover: 'Popover', PopoverContent: 'PopoverContent', PopoverTrigger: 'PopoverTrigger' },
    '@/Components/metronic/input': { Input: 'Input' }, '@/lib/holiday-calendar': dates,
    '@daypicker/react/style.css': {}, './holiday-calendar.css': {},
  }, props, exportName) };
}

test('web calendar enforces office date restrictions and keeps WIB dates when selected', async () => {
  const changes = [];
  const { render, dates } = await webPicker({ value: '2026-12-09', min: '2026-12-09', workDays: [1, 2, 3, 4, 5], holidays: ['2026-12-10'], required: true, onChange: date => changes.push(date) });
  render().props.onOpenChange(true);
  const picker = elements(render(), node => node.type === 'DayPicker')[0];
  for (const date of ['2026-12-08', '2026-12-10', '2026-12-12']) assert.equal(picker.props.disabled(dates.calendarDate(date)), true);
  assert.equal(picker.props.disabled(dates.calendarDate('2026-12-11')), false);
  picker.props.onSelect(undefined);
  assert.deepEqual(changes, []);
  picker.props.onSelect(dates.calendarDate('2026-12-11'));
  assert.deepEqual(changes, ['2026-12-11']);
  assert.equal(render().props.open, false);
});

test('web announcement calendar preserves the chosen time and can clear a schedule for immediate publishing', async () => {
  const changes = [];
  const { render } = await webPicker({ id: 'publish', value: '2026-12-09T15:30', onChange: value => changes.push(value) }, 'DateTimePicker');
  const tree = render();
  const date = elements(tree, node => node.type?.name === 'DatePicker')[0];
  date.props.onChange('2027-01-01');
  assert.equal(changes[0], '2027-01-01T15:30');
  const time = elements(tree, node => node.type === 'Input')[0];
  time.props.onChange({ target: { value: '16:45' } });
  assert.equal(changes[1], '2026-12-09T16:45');
  date.props.onChange('');
  assert.equal(changes[2], '');
});

function keyboardScroll(platform = 'android') {
  const listeners = new Map();
  const frames = new Map();
  const states = [];
  const cleanups = [];
  const calls = [];
  let visible = false, focused, frameId = 0;
  const { useKeyboardScroll } = loadTs('src/hooks/use-keyboard-scroll.ts', {
    react: {
      useRef: value => ({ current: value }), useCallback: callback => callback,
      useState: initial => { const index = states.push(typeof initial === 'function' ? initial() : initial) - 1; return [states[index], value => { states[index] = value; }]; },
      useEffect: effect => { const cleanup = effect(); if (cleanup) cleanups.push(cleanup); },
    },
    'react-native': {
      Platform: { OS: platform },
      TextInput: { State: platform === 'web' ? {} : { currentlyFocusedInput: () => focused } },
      Keyboard: {
        isVisible: () => visible,
        addListener: (event, callback) => { listeners.set(event, callback); return { remove: () => listeners.delete(event) }; },
      },
    },
  }, {
    requestAnimationFrame: callback => { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame: id => { frames.delete(id); },
  });
  const result = useKeyboardScroll();
  result.scrollProps.ref.current = { scrollResponderScrollNativeHandleToKeyboard: (...args) => calls.push(args) };
  return {
    ...result, listeners, frames, states, calls,
    focus: input => { focused = input; result.scrollProps.onFocus(); },
    show: () => { visible = true; listeners.get('keyboardDidShow')?.(); },
    hide: () => { visible = false; listeners.get('keyboardDidHide')?.(); },
    flush: () => { for (const callback of frames.values()) callback(); frames.clear(); },
    cleanup: () => cleanups.forEach(cleanup => cleanup()),
    externalFocus: input => { focused = input; },
  };
}

test('reveals the focused password after the keyboard opens and again when switching fields', () => {
  const scroll = keyboardScroll();
  const password = {}, confirmation = {};
  scroll.focus(password);
  assert.equal(scroll.frames.size, 0);
  scroll.show();
  assert.equal(scroll.states[0], true);
  assert.equal(scroll.calls.length, 0); // Measure only after keyboard/layout changes.
  scroll.flush();
  assert.deepEqual(scroll.calls[0], [password, 24, true]);
  scroll.scrollProps.onLayout();
  scroll.focus(confirmation);
  assert.equal(scroll.frames.size, 1);
  scroll.flush();
  assert.deepEqual(scroll.calls[1], [confirmation, 24, true]);
  scroll.hide();
  assert.equal(scroll.states[0], false);
});

test('does not scroll inputs in another modal and releases keyboard listeners when unmounted', () => {
  const scroll = keyboardScroll('ios');
  scroll.focus({});
  scroll.externalFocus({});
  scroll.show(); scroll.flush();
  assert.equal(scroll.calls.length, 0);
  scroll.listeners.get('keyboardDidChangeFrame')();
  assert.equal(scroll.frames.size, 1);
  scroll.cleanup();
  assert.equal(scroll.frames.size, 0);
  assert.equal(scroll.listeners.size, 0);
});

test('web inputs keep browser focus handling without calling unavailable native keyboard methods', () => {
  const scroll = keyboardScroll('web');
  scroll.focus({}); scroll.scrollProps.onLayout();
  assert.equal(scroll.frames.size, 0);
  assert.equal(scroll.listeners.size, 0);
  assert.equal(scroll.calls.length, 0);
});

function webReview(file, component, props) {
  const calls = [];
  let transform = data => data;
  const form = {
    data: null, processing: false, errors: {},
    setData: (key, value) => { form.data[key] = value; },
    // The installed Inertia React adapter returns void here, unlike a fluent API.
    transform: callback => { transform = callback; },
    patch: (url, options) => { calls.push({ url, data: transform(form.data), options }); },
  };
  const dependency = new Proxy({}, { get: (_target, name) => name === '__esModule' ? true : name });
  const imports = {};
  for (const match of readFileSync(path.join(root, file), 'utf8').matchAll(/from ['"]([^'"]+)['"]/g)) {
    if (match[1] !== 'react') imports[match[1]] = dependency;
  }
  imports['@inertiajs/react'] = { useForm: initial => { form.data ??= initial; return form; } };
  const states = [];
  let cursor = 0;
  const exported = loadTs(file, {
    ...imports,
    react: { useState: initial => {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [states[index], value => { states[index] = value; }];
    } },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
  }, { route: (name, id) => `${name}/${id}` });
  return { form, calls, render: () => { cursor = 0; return exported[component](props); } };
}

test('clicking Verifikasi & Aktifkan sends the checked registration data and closes only after success', () => {
  const review = webReview('../resources/js/Pages/Admin/Users.jsx', 'RegistrationReview', { user: { id: 42, created_at: '2026-12-09T01:00:00Z' } });
  elements(review.render(), node => node.type === 'Button')[0].props.onClick();
  let tree = review.render();
  assert.equal(elements(tree, node => node.props?.children === 'Verifikasi & Aktifkan')[0].props.disabled, true);
  elements(tree, node => node.type === 'input')[0].props.onChange({ target: { checked: true } });
  tree = review.render();
  const activate = elements(tree, node => node.props?.children === 'Verifikasi & Aktifkan')[0];
  assert.equal(activate.props.disabled, false);
  activate.props.onClick();
  assert.equal(review.calls.length, 1);
  assert.equal(review.calls[0].url, 'admin.users.registration.review/42');
  assert.equal(review.calls[0].data.status, 'approved');
  assert.equal(review.calls[0].data.data_checked, true);
  review.calls[0].options.onSuccess();
  assert.equal(elements(review.render(), node => node.props?.children === 'Validasi & Verifikasi').length, 1);
});

test('clicking Tolak sends a rejected registration with its note and prevents submission while processing', () => {
  const review = webReview('../resources/js/Pages/Admin/Users.jsx', 'RegistrationReview', { user: { id: 42 } });
  elements(review.render(), node => node.type === 'Button')[0].props.onClick();
  const tree = review.render();
  elements(tree, node => node.type === 'Textarea')[0].props.onChange({ target: { value: 'Data belum cocok dengan HR.' } });
  const reject = elements(tree, node => node.props?.children === 'Tolak')[0];
  reject.props.onClick();
  assert.equal(review.calls[0].data.status, 'rejected');
  assert.equal(review.calls[0].data.review_note, 'Data belum cocok dengan HR.');
  review.form.processing = true;
  reject.props.onClick();
  assert.equal(review.calls.length, 1);
  assert.equal(elements(review.render(), node => node.props?.role === 'status').length, 1);
});

for (const [button, status] of [['Setujui', 'approved'], ['Tolak', 'rejected']]) {
  test(`clicking ${button} sends the correct request review without chaining transform`, () => {
    const review = webReview('../resources/js/Pages/Requests.jsx', 'ReviewCard', { item: { id: 73, user: { name: 'Pegawai' }, date: '2026-12-09' } });
    elements(review.render(), node => node.props?.children === button)[0].props.onClick();
    assert.equal(review.calls.length, 1);
    assert.equal(review.calls[0].url, 'requests.review/73');
    assert.equal(review.calls[0].data.status, status);
    assert.equal(review.calls[0].options.preserveScroll, true);
  });
}
