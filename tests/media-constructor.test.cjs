const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = readFileSync(path.join(__dirname, '../modules/common/js/popcorn/plugins/popcorn.mediaconstructor.js'), 'utf8');

// Exercise the real shared constructor across its mediaPlayer boundary. The
// browser fixtures cover the actual MediaElement player and MP4 playback.
function initialize(mediaData, mainMedia) {
    let playerOptions, video;
    const videoSelection = {
        get 0() { return video; },
        attr(name, value) {
            if (value === undefined) return video[name];
            video[name] = value;
            return this;
        },
        parents() { return { attr() { return 'mep_test'; } }; }
    };
    const holder = {
        attr() { return 'video-holder'; },
        find(selector) {
            assert.equal(selector, 'video');
            return videoSelection;
        }
    };
    const context = {
        $(markup) {
            assert.match(markup, /^<div class="popcornMedia/);
            return {
                appendTo(target) { assert.equal(target, holder); return this; },
                attr() { return this; },
                css() { return this; },
                mediaPlayer(options) {
                    playerOptions = options;
                    video = options.element || { nodeName: 'VIDEO' };
                    return this;
                }
            };
        },
        Popcorn: Object.assign(element => ({ media: element }), { fixYouTubeVimeo: url => url })
    };
    vm.runInNewContext(source, context, { filename: 'popcorn.mediaconstructor.js' });
    const popcorn = context.loadMedia(holder, 'video', mediaData, mainMedia);
    return { popcorn, playerOptions, video };
}

test('shared video constructor preserves an authored element, metadata and start/end settings together', () => {
    const original = { nodeName: 'VIDEO', id: 'authored-video', className: 'project-video', captionTrack: {} };
    const frames = [2, 8];
    const { popcorn, playerOptions, video } = initialize({
        media: 'media/example.mp4?x=1&y=2', element: original, tip: 'Accessible video',
        autoplay: 'false', pageName: 'textVideo', startEndFrame: frames
    }, false);

    assert.equal(playerOptions.element, original);
    assert.equal(playerOptions.title, 'Accessible video');
    assert.equal(playerOptions.startEndFrame, frames);
    assert.equal(playerOptions.source, 'media/example.mp4?x=1&y=2');
    assert.equal(playerOptions.autoPlay, 'false');
    assert.equal(playerOptions.pageName, 'textVideo');
    assert.equal(video, original);
    assert.equal(popcorn.media, original);
    assert.equal(original.id, 'authored-video');
});

test('shared video constructor still creates dedicated-page media and forwards start/end settings', () => {
    const frames = [3, 10];
    const { popcorn, playerOptions, video } = initialize({
        media: 'media/example.mp4', tip: 'Video', autoplay: 'false', startEndFrame: frames
    }, true);

    assert.equal(playerOptions.element, undefined);
    assert.equal(playerOptions.title, undefined);
    assert.equal(playerOptions.startEndFrame, frames);
    assert.equal(playerOptions.pageName, 'mediaLesson');
    assert.equal(video.id, 'mainVideo');
    assert.equal(popcorn.media, video);
});
