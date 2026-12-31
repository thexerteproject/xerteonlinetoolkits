const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '../modules/xerte/parent_templates/Nottingham');
const source = readFileSync(path.join(root, 'common/js/xenith.js'), 'utf8');
const siteSource = readFileSync(path.join(root, '../../../site/parent_templates/site/common/js/application.js'), 'utf8');

function fixture(params = {}, player = 'Nottingham') {
    const empty = { length: 0, find() { return this; }, html() { return this; } };
    const projectData = {};
    // Only the DOM boundary is stubbed. Run the real variable initialization,
    // calculation, XML traversal and replacement code together.
    function $(value) {
        if (value === projectData) return { find: () => ({ attr: name => params[name] }) };
        if (typeof value !== 'string' || /^[#.]/.test(value)) return empty;
        let content = value;
        return {
            length: value.startsWith('<') ? 1 : 0,
            find: () => empty,
            html(value) {
                if (value === undefined) return content;
                content = value;
                return this;
            }
        };
    }
    $.trim = value => String(value).trim();
    $.isNumeric = value => value !== '' && value != null && Number.isFinite(Number(value));
    $.inArray = (value, array) => array.indexOf(value);
    const context = vm.createContext({
        $, jQuery: $, x_params: params,
        window: { location: { protocol: 'http:' } },
        document: { createElement: () => ({ innerHTML: '' }) },
        x_languageData: empty, languageData: empty, data: projectData, authorSupport: false,
        XENITH: { GLOSSARY: { insertText: text => text } }
    });
    let variables;
    if (player === 'Site') {
        vm.runInContext(siteSource.slice(siteSource.indexOf('function checkDecimalSeparator('), siteSource.indexOf('// _____ VARIABLES _____')), context);
        vm.runInContext(siteSource.slice(siteSource.indexOf('// _____ VARIABLES _____'), siteSource.indexOf('//scroll reveal code')), context);
        variables = context.XBOOTSTRAP.VARIABLES;
    } else {
        vm.runInContext(source.slice(source.indexOf('function x_getLangInfo('), source.indexOf('// function maximises LO size')), context);
        vm.runInContext(source.slice(source.indexOf('function x_checkDecimalSeparator('), source.indexOf('// ___ FUNCTIONS CALLED FROM PAGE MODELS')), context);
        vm.runInContext(source.slice(source.indexOf('// ***** VARIABLES *****'), source.indexOf('// ***** GLOSSARY *****')), context);
        vm.runInContext(source.slice(source.indexOf('// _____ GLOBAL VARIABLES _____'), source.indexOf('// ***** TABLE OF CONTENTS MENU *****')), context);
        variables = context.XENITH.VARIABLES;
    }
    // Use the same eleven-column format saved by the variables DataGrid.
    variables.init([
        ['a', '5'], ['b', '[a]*2'], ['zero', '0'], ['fraction', '2.5']
    ].map(fields => fields.concat(Array(11 - fields.length).fill(' ')).join('|')).join('||'));
    return context;
}

function node(nodeName, attributes = {}, childNodes = []) {
    const attrs = Object.entries(attributes).map(([name, nodeValue]) => ({ name, nodeValue }));
    return { nodeName, nodeValue: null, attributes: attrs, childNodes,
        getAttribute: name => attrs.find(attr => attr.name === name)?.nodeValue ?? null };
}

test('chart variables stay numeric through XML replacement and chart drawing', () => {
    const context = fixture();
    const series = node('series', { name: 'Values', colour: '0xFF0000', data: 'A|[a]||Zero|[zero]||B|[b]' });
    const page = node('chart', { chartType: 'bar' }, [series]);
    context.x_findText(page);
    assert.equal(series.getAttribute('data'), 'A|5||Zero|0||B|10');

    const rectangles = [];
    const canvas = { translate() {}, fill() {}, stroke() {},
        fillRect(...args) { rectangles.push(args); } };
    context.document.getElementById = () => ({ getContext: () => canvas });
    context.x_currentPageXML = page;
    context.x_getAvailableHeight = () => 200;
    context.x_getColour = () => '#ff0000';
    context.x_responsive = [{}];
    context.$x_body = { css: () => '12px' };
    const selection = { hide() {}, show() {}, width: () => 300, prop: () => true, css: () => '12px' };
    context.$ = value => value === page ? { children: () => ({ each: fn => fn.call(series) }) } : selection;
    const chartSource = readFileSync(path.join(root, 'models/chart.html'), 'utf8')
        .match(/<script[^>]*>([\s\S]*?)<\/script>/)[1].replace('chart.init();', '');
    vm.runInContext(chartSource, context);
    context.chart.doAxesAndLabels = () => {};
    context.chart.draw();
    assert.deepEqual(rectangles.map(rect => rect[3]), [-85, -0, -170]);
});

test('data grids retain cell markup and use plain variable values on other page types', () => {
    for (const type of ['documentation', 'grid', 'table']) {
        const context = fixture();
        const page = node(type, { data: '<strong>Cell</strong>|[a]||[a]|[b]' });
        context.x_findText(page);
        assert.equal(page.getAttribute('data'), '<strong>Cell</strong>|5||5|10');
    }
});

test('normal text keeps variable spans, editable inputs and submit controls', () => {
    const context = fixture();
    const page = node('text', { text: '<p>[a] [=a] [+submit]</p>' });
    context.x_findText(page);
    assert.equal(page.getAttribute('text'), '<p><span class="x_var x_var_a">5</span> <input type="text" name="a" class="x_varInput"> <input type="submit" value="Submit" class="x_varSubmit"></p>');
    context.XENITH.VARIABLES.setVariable('a', '7');
    context.x_findText(page, false, ['variables']);
    assert.match(page.getAttribute('text'), /<span class="x_var x_var_a">7<\/span>/);
});

test('shared replacement preserves decimal formatting and variable type filtering', () => {
    const context = fixture({ decimalseparator: 'comma', globalVars: 'true' });
    context.XENITH.GLOBALVARS = { replaceGlobalVars: text => text.replace('[global]', 'Global value') };
    const page = node('table', { data: 'Value|[fraction]' });
    context.x_findText(page);
    assert.equal(page.getAttribute('data'), 'Value|2,5');
    assert.equal(context.x_insertVariables('<p>[a] [global]</p>', 'variables'), '<p><span class="x_var x_var_a">5</span> [global]</p>');
    assert.equal(context.x_insertVariables('<p>[a] [global]</p>', 'globalVariables'), '<p>[a] Global value</p>');
    assert.equal(context.x_insertVariables('<p>[a] [global]</p>'), '<p><span class="x_var x_var_a">5</span> Global value</p>');
});

test('inline calculations return plain values in chart data', () => {
    const context = fixture();
    const page = node('series', { data: 'Calculated|[{[a]*2}]||Zero|[{[zero]*2}]' });
    context.x_findText(page);
    assert.equal(page.getAttribute('data'), 'Calculated|10||Zero|0');
});

test('decimal-comma calculations use numeric values before formatting the result', () => {
    const context = fixture({ decimalseparator: 'comma' });
    const page = node('text', { text: '<p>[{[fraction]*2}] [{[fraction]/2}]</p>' });
    context.x_findText(page);
    assert.equal(page.getAttribute('text'), '<p><span class="x_var x_dyn_1">5</span> <span class="x_var x_dyn_2">1,25</span></p>');
    context.XENITH.VARIABLES.setVariable('fraction', '3,5');
    context.x_findText(page, false, ['variables']);
    assert.equal(page.getAttribute('text'), '<p><span class="x_var x_dyn_1">7</span> <span class="x_var x_dyn_2">1,75</span></p>');
});

test('decimal-comma calculations in data grids retain rounding and plain output', () => {
    const context = fixture({ decimalseparator: 'comma' });
    const page = node('table', { data: 'Rounded|[{[fraction]/3},2]' });
    context.x_findText(page);
    assert.equal(page.getAttribute('data'), 'Rounded|0,83');
});

test('Site decimal-comma calculations use numeric values and format the initial result', () => {
    const context = fixture({ decimalseparator: 'comma' }, 'Site');
    const variables = context.XBOOTSTRAP.VARIABLES;
    const text = variables.replaceVariables('<p>[{[fraction]*2}] [{[fraction]/2}] [{[fraction]/3},2]</p>');
    assert.equal(text, '<p><span class="x_var x_dyn_1">5</span> <span class="x_var x_dyn_2">1,25</span> <span class="x_var x_dyn_3">0,83</span></p>');
    assert.equal(variables.replaceVariables(text), text, 'subsequent updates retain the same result and identifiers');
});

test('adaptive-content block attributes retain variable substitution and input controls', () => {
    const context = fixture();
    const page = node('adaptiveContent', {}, [node('block', { adaptiveContent: '<p>[a] [=a] [+submit]</p>' })]);
    context.x_findText(page);
    assert.equal(page.childNodes[0].getAttribute('adaptiveContent'), '<p><span class="x_var x_var_a">5</span> <input type="text" name="a" class="x_varInput"> <input type="submit" value="Submit" class="x_varSubmit"></p>');
});

for (const player of ['Nottingham', 'Site']) {
    test(player + ' combines author and global variables in titles or footer text and honors the global-variable setting', () => {
        const params = { globalVars: 'true' };
        const context = fixture(params, player);
        context.globalVars = { todayYear: '2026' };
        const replace = player === 'Site'
            ? text => context.XBOOTSTRAP.GLOBALVARS.replaceGlobalVars(context.XBOOTSTRAP.VARIABLES.replaceVariables(text))
            : text => context.x_insertVariables(text);
        assert.equal(replace('<p>[a] {globalVars.todayYear}</p>'), '<p><span class="x_var x_var_a">5</span> <span class="x_globalVar">2026</span></p>');
        params.globalVars = 'false';
        assert.equal(replace('<p>[a] {globalVars.todayYear}</p>'), '<p><span class="x_var x_var_a">5</span> {globalVars.todayYear}</p>');
    });
}
