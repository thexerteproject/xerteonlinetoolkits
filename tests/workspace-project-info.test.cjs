const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {}, console });
vm.runInContext(readFileSync(path.join(__dirname, '../website_code/scripts/template_management.js'), 'utf8'), context);

function projectInfo() {
    return {
        template_id: 37, fetch_statistics: true, lti_published: true,
        xapi_url: '/xapi_launch.php?template_id=37&group=groupname',
        labels: {
            id: 'ID', created: 'Created on', modified: 'Last modified on', template: 'Template',
            player: 'Player', size: 'Project size', access: 'Access', views: 'Views', url: 'URL',
            shared: 'Shared', notShared: 'Not shared', embed: 'Embed Code',
            ltiPublished: 'LTI: This project is published as an LTI tool',
            xapiPublished: 'xAPI: xAPI is enabled for this project through the following link:'
        },
        panels: {
            project: {
                templateId: 37, displayName: 'xAPI test', dateCreated: '2026-12-18 17:08:34',
                dateModified: '2026-12-18 17:12:08', templateUsed: 'Xerte Online Toolkit',
                engine: { selectedEngine: 'javascript', selectedEngineLabel: 'HTML5' },
                access: 'Private', numberOfViews: 0, playUrl: null
            },
            media: { quotaBytes: 0, quotaMb: '0' }, sharing: { empty: true }
        }
    };
}

test('private LTI/xAPI projects retain their status, launch link and graph placeholder', () => {
    const info = projectInfo();
    const html = context.renderWorkspaceTemplateInfo(info);
    assert.match(html, /LTI: This project is published as an LTI tool/);
    assert.match(html, /xAPI: xAPI is enabled/);
    assert.match(html, /href="\/xapi_launch.php\?template_id=37&amp;group=groupname"/);
    assert.match(html, /<strong>Access<\/strong>: Private/);
    assert.match(html, /id="graph_37" class="statistics"/);
});

test('the workspace uses the player display label without changing its internal engine', () => {
    const info = projectInfo();
    const html = context.renderWorkspaceTemplateInfo(info);
    assert.match(html, /<strong>Player<\/strong>: HTML5/);
    assert.equal(info.panels.project.engine.selectedEngine, 'javascript');
    assert.doesNotMatch(html, />: javascript/);
});

test('project size includes zero and uses the legacy megabyte rounding', () => {
    const info = projectInfo();
    assert.match(context.renderWorkspaceTemplateInfo(info), /<strong>Project size<\/strong>: 0 MB/);
    info.panels.media.quotaBytes = 1234567;
    assert.match(context.renderWorkspaceTemplateInfo(info), /<strong>Project size<\/strong>: 1\.23 MB/);
    info.panels.media = { error: 'no_access' };
    assert.doesNotMatch(context.renderWorkspaceTemplateInfo(info), /Project size/);
});

test('disabled publishing and statistics do not show stale status or launch links', () => {
    const info = projectInfo();
    info.lti_published = false;
    info.xapi_url = null;
    info.fetch_statistics = false;
    const html = context.renderWorkspaceTemplateInfo(info);
    assert.doesNotMatch(html, /LTI:|xAPI:|xapi_launch|graph_37/);
    assert.match(html, /xAPI test/);
});

test('workspace fields and publication messages use translated labels from the API', () => {
    const info = projectInfo();
    info.labels.player = 'Localized player';
    info.labels.size = 'Localized size';
    info.labels.notShared = 'Localized not shared';
    info.labels.ltiPublished = 'Localized LTI status';
    info.labels.xapiPublished = 'Localized xAPI status';
    const html = context.renderWorkspaceTemplateInfo(info);
    for (const text of ['Localized player', 'Localized size', 'Localized not shared', 'Localized LTI status', 'Localized xAPI status']) {
        assert.ok(html.includes(text), text);
    }
    assert.doesNotMatch(html, /<strong>Player|<strong>Project size|>Not shared/);
});

test('project names, labels and launch URLs are escaped in the rendered HTML', () => {
    const info = projectInfo();
    info.panels.project.displayName = '<script>alert(1)</script>';
    info.labels.ltiPublished = '<b>Localized status</b>';
    info.xapi_url = '/xapi_launch.php?template_id=37&group="example"';
    const html = context.renderWorkspaceTemplateInfo(info);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(html, /&lt;b&gt;Localized status&lt;\/b&gt;/);
    assert.match(html, /group=&quot;example&quot;/);
    assert.doesNotMatch(html, /<script>|<b>Localized status/);
});
