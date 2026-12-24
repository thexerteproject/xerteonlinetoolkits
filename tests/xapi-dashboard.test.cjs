const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
function fixture() {
    const requests = [], elements = new Map(), ajax = [];
    const $ = selector => {
        if (!elements.has(selector)) elements.set(selector, {
            value: '', html(value) { this.value = value; return this; },
            text(value) { this.value = value; return this; }
        });
        return elements.get(selector);
    };
    $.each = (object, callback) => Object.entries(object).forEach(([key, value]) => callback(key, value));
    $.ajax = options => { ajax.push(options); return { done() { return this; }, fail() { return this; } }; };
    const moment = () => ({ diff: () => 0 });
    moment.duration = () => ({ as: () => 1 });
    const context = vm.createContext({
        $, moment, console, setTimeout, window: {},
        ADL: {
            XAPIDashboard: function () {},
            XAPIWrapper: {
                changeConfig() {}, searchParams: () => ({}),
                getStatements(search, more, callback) { requests.push({ search, more, callback }); }
            }
        }
    });
    vm.runInContext(readFileSync(path.join(root, 'languages/en-GB/website_code/scripts/xapi_dashboard_data.js'), 'utf8'), context);
    vm.runInContext(readFileSync(path.join(root, 'website_code/scripts/xapi_dashboard_data.js'), 'utf8'), context);
    const state = () => new context.DashboardState({
        lrs: { lrsendpoint: '/proxy', lrskey: '', lrssecret: '' }, dashboard: { display_options: '{}' }
    });
    return { context, state, requests, elements, ajax };
}

test('missing or malformed xAPI responses finish with an error instead of throwing', () => {
    for (const body of [undefined, null, {}, { statements: 'invalid' }]) {
        const f = fixture(), state = f.state(), errors = [];
        state.getStatements({}, false, error => errors.push(error));
        f.requests[0].callback(null, {}, body);
        assert.equal(errors.length, 1);
        assert.match(errors[0].message, /Unable to load xAPI statistics/);
        assert.equal(state.rawData.length, 0);
    }
});

test('proxy configuration errors reach the dashboard and discard partial pages', () => {
    const f = fixture(), state = f.state(), errors = [];
    state.getStatements({}, false, error => errors.push(error));
    f.requests[0].callback(null, {}, { statements: [{ actor: {} }], more: '/next' });
    f.requests[1].callback('request failed', {
        responseText: JSON.stringify({ error: { message: 'Configure a learning record store.' } })
    });
    assert.equal(errors[0].message, 'Configure a learning record store.');
    assert.equal(state.rawData.length, 0);
});

test('valid empty results and paginated results retain the success path', () => {
    for (const paging of [false, true]) {
        const f = fixture(), state = f.state(), calls = [];
        state.getStatements({}, false, error => calls.push(error));
        f.requests[0].callback(null, {}, { statements: paging ? [{ actor: {} }] : [], more: paging ? '/next' : '' });
        if (paging) f.requests[1].callback(null, {}, { statements: [{ actor: {} }], more: '' });
        assert.deepEqual(calls, [undefined]);
        assert.equal(state.rawData.length, paging ? 2 : 0);
    }
});

test('simultaneous dashboards keep their own statement buffers', () => {
    const f = fixture(), first = f.state(), second = f.state();
    first.getStatements({}, false, () => {});
    second.getStatements({}, false, () => {});
    f.requests[0].callback(null, {}, { statements: [{ id: 'first', actor: {} }] });
    f.requests[1].callback(null, {}, { statements: [{ id: 'second', actor: {} }] });
    assert.equal(first.rawData[0].id, 'first');
    assert.equal(second.rawData[0].id, 'second');
});

test('database-query errors reach the completion callback', async () => {
    const f = fixture(), state = f.state();
    state.info.lrs.db = true;
    state.httpGetStatements = async () => null;
    const error = await new Promise(resolve => state.getStatements({}, false, resolve));
    assert.match(error.message, /invalid statements response/);
});

test('dashboard failures use the selected language variables', async () => {
    const f = fixture(), state = f.state(), errors = [];
    f.context.XAPI_DASHBOARD_DATA_RETRIEVE_ERROR = 'Localized retrieval error';
    f.context.XAPI_DASHBOARD_DATA_INVALID_RESPONSE = 'Localized statements error';
    f.context.XAPI_DASHBOARD_DATA_INVALID_AGGREGATE_RESPONSE = 'Localized aggregate error';
    state.getStatements({}, false, error => errors.push(error));
    f.requests[0].callback(null, {}, undefined);
    assert.equal(errors[0].message, 'Localized retrieval error');

    state.info.lrs.db = true;
    state.httpGetStatements = async () => null;
    const databaseError = await new Promise(resolve => state.getStatements({}, false, resolve));
    assert.equal(databaseError.message, 'Localized statements error');

    state.fetchData({}, '', [], '', [], '/aggregate?', '', ['{}'], 0,
        error => errors.push(error), null, '#loader', 'Loading');
    f.ajax[0].success('not JSON');
    assert.equal(errors[1].message, 'Localized aggregate error');
});

test('aggregate network and invalid-JSON responses complete with errors', () => {
    for (const networkError of [false, true]) {
        const f = fixture(), state = f.state(), errors = [];
        state.clear();
        state.fetchData({}, '', [], '', [], '/aggregate?', '', ['{}'], 0,
            error => errors.push(error), null, '#loader', 'Loading');
        if (networkError) f.ajax[0].error({});
        else f.ajax[0].success('not JSON');
        assert.equal(errors.length, 1);
        assert.ok(errors[0].message);
    }
});

test('valid aggregate results still complete successfully', async () => {
    const f = fixture(), state = f.state();
    state.clear();
    const completion = new Promise(resolve => state.fetchData({}, '', [], '', [], '/aggregate?', '', ['{}'], 0,
        resolve, null, '#loader', 'Loading'));
    f.ajax[0].success(JSON.stringify([{ statement: { id: 'aggregate-result' } }]));
    const result = await completion;
    assert.equal(result[0].id, 'aggregate-result');
    assert.equal(state.rawData[0].id, 'aggregate-result');
});

test('workspace statistics replace the spinner with an error message', () => {
    const f = fixture();
    f.context.document = { getElementById: () => ({ innerHTML: '' }) };
    f.context.apiV1Url = route => route;
    f.context.apiUnpack = response => response;
    f.context.site_url = '/';
    f.context.xAPIDashboard = function () {
        this.getStatements = (q, one, callback) => callback({ message: 'LRS not configured' });
        this.drawActivityChart = () => assert.fail('Failed requests must not draw an empty chart');
    };
    vm.runInContext(readFileSync(path.join(root, 'website_code/scripts/template_management.js'), 'utf8'), f.context);
    f.context.renderWorkspaceTemplateInfo = () => '';
    f.context.disableReadOnlyButtons = () => {};
    f.context.$.ajax = () => ({
        done(callback) {
            callback({ template_id: 42, fetch_statistics: true, lrs: {}, dashboard: { default_period: 14 } });
            return this;
        }, fail() { return this; }
    });
    f.context.getProjectInformation(1, 42);
    assert.equal(f.elements.get('#graph_42').value, 'LRS not configured');
});

test('an unconfigured proxy returns a structured 503 without contacting an LRS', () => {
    const script = `
        $xerte_toolkits_site = new stdClass();
        $_SESSION = ['toolkits_language' => 'en-XX', 'XAPI_PROXY' => ['lrsendpoint' => '', 'aggregate' => false]];
        ob_start();
        register_shutdown_function(function () {
            $body = json_decode(ob_get_clean(), true);
            echo json_encode(['status' => http_response_code(), 'body' => $body]);
        });
        require 'xapi_proxy.php';
    `;
    const result = spawnSync('php', ['-d', 'xdebug.mode=off', '-r', script], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const response = JSON.parse(result.stdout);
    assert.equal(response.status, 503);
    assert.equal(response.body.error.code, 'lrs_not_configured');
    assert.match(response.body.error.message, /Configure a learning record store/);
});

test('proxy transport failures return a structured 502 instead of an empty 200', () => {
    const script = `
        $xerte_toolkits_site = new stdClass();
        define('XAPI_PROXY_LRS_UNREACHABLE', 'Localized LRS connection error');
        $_SESSION = ['XAPI_PROXY' => [
            'lrsendpoint' => 'unsupported-scheme://fixture.invalid', 'aggregate' => false,
            'db' => false, 'lrskey' => 'fixture', 'lrssecret' => 'fixture'
        ]];
        $_SERVER['REQUEST_URI'] = '/xapi_proxy.php/statements?limit=1';
        $_SERVER['REQUEST_METHOD'] = 'GET';
        $_SERVER['HTTP_USER_AGENT'] = 'xapi-regression-test';
        ob_start();
        register_shutdown_function(function () {
            $body = json_decode(ob_get_clean(), true);
            echo json_encode(['status' => http_response_code(), 'body' => $body]);
        });
        require 'xapi_proxy.php';
    `;
    const result = spawnSync('php', ['-d', 'xdebug.mode=off', '-r', script], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const response = JSON.parse(result.stdout);
    assert.equal(response.status, 502);
    assert.equal(response.body.error.code, 'lrs_unreachable');
    assert.equal(response.body.error.message, 'Localized LRS connection error');
});
