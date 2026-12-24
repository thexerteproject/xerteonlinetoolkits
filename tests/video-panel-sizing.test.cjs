const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

// Run the real page models at the DOM/player boundary; no media decoding or
// browser layout is needed to check the dimensions sent to the shared player.
function panelFixture(name, dimensions, audioPlayers = 0) {
    const sizes = [], styles = {}, empty = { each() {}, length: 0 };
    const metadata = dimensions ? { 'max-width': dimensions[0], 'max-height': dimensions[1] } : {};
    const embed = {}, embeddedSizes = [];
    let includeEmbed = false;
    const transcript = {
        present: false,
        currentWidth: undefined,
        hasClass: () => transcript.present,
        width(value) { this.currentWidth = value; }
    };
    let audioResizes = 0;
    const audioControl = { outerWidth: () => 100 };
    const audio = {
        closest(selector) {
            if (selector === '.popcornMedia') return { width: () => 300 };
            assert.equal(selector, '.mejs-inner');
            return { find: () => ({ children: () => ({ each(fn) { fn.call(audioControl); } }) }) };
        }
    };
    const panel = {
        width: () => 300,
        height: () => 210,
        children: () => ({ outerHeight: () => 20 })
    };
    const holder = {
        data(key) {
            if (typeof key === 'object') { Object.assign(metadata, key); return this; }
            return metadata[key];
        },
        width: () => styles.width,
        closest: () => panel,
        hasClass: () => true,
        css(values) { Object.assign(styles, values); return this; },
        children: () => empty,
        mediaPlayerSize(w, h) { sizes.push([w, h]); return this; },
        next: () => transcript
    };
    const video = { closest: () => holder };
    const panelHolder = { find: () => empty };
    const context = {
        x_currentPage: 0,
        x_currentPageXML: { getAttribute: () => null },
        $x_window: { resize() { audioResizes++; } },
        resizeEmbededMedia(target, options) {
            assert.equal(target, embed);
            embeddedSizes.push(options.ratio);
        },
        $(value) {
            if (value === video) return video;
            if (value === audio || value === audioControl) return value;
            if (value === embed) return embed;
            if (value === '.popcornMedia.embed') return { each(fn) { if (includeEmbed) fn.call(embed); } };
            if (value === '.popcornMedia video') return { each(fn) { fn.call(video); } };
            if (value === '.popcornMedia audio') return { each(fn) {
                for (let i = 0; i < audioPlayers; i++) fn.call(audio);
            } };
            if (value === '.panelTitle') return { outerHeight: () => 20 };
            if (value === '#panelHolder') return panelHolder;
            if (value === '#pageContents') return { data: () => undefined };
            if (value === context.x_currentPageXML) return { children: () => ({ attr: () => undefined }) };
            return empty;
        }
    };
    const source = readFileSync(path.join(__dirname, '../modules/xerte/parent_templates/Nottingham/models', name + '.html'), 'utf8')
        .match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]
        .replace(name + '.init();', '');
    vm.runInNewContext(source, context, { filename: name + '.html' });
    const model = context[name];
    model.setUp = () => {};
    model.pageChanged();
    return {
        resize: () => model.resizeMedia(),
        receiveMetadata: dimensions => model.mediaMetadata(video, dimensions),
        includeEmbed() { includeEmbed = true; },
        sizes, styles, panel, metadata, transcript, embeddedSizes,
        get audioResizes() { return audioResizes; }
    };
}

for (const name of ['interactiveVideo', 'mediaLesson']) {
    test(name + ' preserves the video aspect ratio inside the space below its title', () => {
        const fixture = panelFixture(name, [640, 480]);
        fixture.resize();
        assert.deepEqual(fixture.sizes, [[253, 190]]);
        assert.equal(fixture.styles.width, 253, 'holder and player must have the same explicit width');
        assert.equal(fixture.styles.height, 190);

        fixture.panel.width = () => 200;
        fixture.resize();
        assert.deepEqual(fixture.sizes[1], [200, 150]);
    });

    test(name + ' waits for metadata and measurable panel space before sizing', () => {
        const fixture = panelFixture(name);
        fixture.resize();
        assert.deepEqual(fixture.sizes, []);
        assert.deepEqual(fixture.styles, {});

        const hidden = panelFixture(name, [640, 480]);
        hidden.panel.width = () => 0;
        hidden.resize();
        assert.deepEqual(hidden.sizes, []);
        assert.deepEqual(hidden.styles, {});
    });

    test(name + ' retries after metadata and preserves the original dimensions across shrinking and growing', () => {
        const fixture = panelFixture(name);
        fixture.transcript.present = true;
        fixture.resize();
        fixture.receiveMetadata([640, 480]);
        assert.deepEqual(fixture.sizes, [[253, 190]]);
        assert.equal(fixture.transcript.currentWidth, 253);

        fixture.panel.width = () => 200;
        fixture.resize();
        assert.deepEqual(fixture.sizes[1], [200, 150]);
        assert.equal(fixture.transcript.currentWidth, 200);

        fixture.panel.width = () => 1000;
        fixture.panel.height = () => 1000;
        fixture.resize();
        assert.deepEqual(fixture.sizes[2], [640, 480], 'grow back to native size without upscaling');
        assert.equal(fixture.transcript.currentWidth, 640);
        assert.deepEqual(fixture.metadata, { 'max-width': 640, 'max-height': 480 });

        fixture.panel.width = () => 0;
        fixture.resize();
        assert.equal(fixture.sizes.length, 3, 'hidden panels should retain their last valid player size');
        assert.equal(fixture.styles.width, 640);
        assert.equal(fixture.styles.height, 480);
    });

    test(name + ' continues resizing embedded providers while native video metadata is pending', () => {
        const fixture = panelFixture(name);
        fixture.includeEmbed();
        fixture.resize();
        assert.deepEqual(fixture.embeddedSizes, [16 / 9]);
        assert.deepEqual(fixture.sizes, []);
    });
}

test('mediaLesson retains the single resize notification for audio controls', () => {
    const fixture = panelFixture('mediaLesson', undefined, 2);
    fixture.resize();
    assert.equal(fixture.audioResizes, 1, 'multiple audio players should trigger one notification per pass');
    fixture.resize();
    assert.equal(fixture.audioResizes, 2, 'the audio resize guard must reset on each pass');
});
