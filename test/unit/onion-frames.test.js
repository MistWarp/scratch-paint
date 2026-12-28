import {frameBounds, framesFor, tintPixels} from '../../src/helper/onion-frames';

const settings = {
    enabled: true,
    previous: 4,
    next: 2,
    opacity: 25,
    opacityStep: 15,
    mode: 'tint',
    beforeTint: '#ff0000',
    afterTint: '#0000ff'
};

test('guides exclude the current frame, respect ends and skip invisible frames', () => {
    expect(framesFor(3, 5, settings)).toEqual([
        {index: 1, opacity: 0.1, tint: '#ff0000'},
        {index: 2, opacity: 0.25, tint: '#ff0000'},
        {index: 4, opacity: 0.25, tint: '#0000ff'}
    ]);
    expect(framesFor(0, 2, {...settings, enabled: false})).toEqual([]);
    expect(framesFor(0, 2, {...settings, mode: 'merge'})[0].tint).toBeNull();
});

test('bitmap and double-resolution vector art share the same pivot', () => {
    const center = {x: 480, y: 360};
    const expected = {x: 540, y: 310, width: 100, height: 200};
    expect(frameBounds({naturalWidth: 100, naturalHeight: 200}, {x: -10, y: 150}, center)).toEqual(expected);
    expect(frameBounds({naturalWidth: 50, naturalHeight: 100}, {x: -5, y: 75, vector: true}, center)).toEqual(expected);
});

test('tint keeps detail and alpha', () => {
    const pixels = new Uint8ClampedArray([0, 0, 0, 66, 255, 255, 255, 255]);
    tintPixels(pixels, '#0000ff');
    expect([...pixels]).toEqual([0, 0, 85, 66, 0, 0, 255, 255]);
});

test('a viewBox without intrinsic dimensions aligns its pivot to the editor center', () => {
    const costume = {vector: true, x: 60, y: 60, left: 10, top: 20, width: 100, height: 80};
    expect(frameBounds({naturalWidth: 300, naturalHeight: 150}, costume, {x: 480, y: 360}))
        .toEqual({width: 200, height: 160, x: 480, y: 360});
});
