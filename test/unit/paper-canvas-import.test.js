/* eslint-env jest, browser */
import paper from '@turbowarp/paper';
import PaperCanvas from '../../src/containers/paper-canvas.jsx';
import {setupLayers} from '../../src/helper/layer';
import {CENTER} from '../../src/helper/view';
import Formats from '../../src/lib/format';
import {isImportingImage} from '../../src/lib/tw-is-importing-image';

const makeCanvas = () => {
    const canvas = new PaperCanvas.WrappedComponent({
        changeFormat: jest.fn(),
        onImportError: jest.fn(),
        updateViewBounds: jest.fn(),
        undoSnapshot: jest.fn()
    });
    canvas.recalibrateSize = jest.fn();
    return canvas;
};

const brokenArc = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">' +
    '<path d="M0 0 A1e200 1e200 0 0 1 10 10" fill="#ff0000"/></svg>';

const pixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const importRaster = (attributes, extra = '', size = 'width="20" height="20"') => {
    const canvas = makeCanvas();
    canvas.importSvg('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ' +
        `width="20" height="20">${extra}<g><image ${size} ${attributes}/></g></svg>`);
    const raster = canvas.queuedSvg.getItems({class: paper.Raster})[0];
    canvas.clearQueuedImport();
    return raster;
};

describe('PaperCanvas SVG import', () => {
    beforeEach(() => {
        paper.setup(document.createElement('canvas'));
        setupLayers(Formats.VECTOR);
    });
    afterEach(() => paper.project.remove());

    test('a plain href supplies the embedded picture to Paper', () => {
        expect(importRaster(`href="${pixel}"`).source).toBe(pixel);
    });

    test('a plain href takes precedence over the legacy link even when gradients need repair', () => {
        const gradient = '<defs><linearGradient id="fill"><stop offset="0" stop-color="red"/></linearGradient></defs>';
        expect(importRaster(`xlink:href="data:image/png;base64,AAAA" href="${pixel}"`, gradient).source).toBe(pixel);
    });

    test('legacy embedded pictures still load', () => {
        expect(importRaster(`xlink:href="${pixel}"`).source).toBe(pixel);
    });

    test('a remote href is never promoted to a Paper image source', () => {
        expect(importRaster(`href="https://example.invalid/file" xlink:href="${pixel}"`).source).toBe(pixel);
    });

    test('embedded pictures with automatic dimensions keep their size and aspect ratio', () => {
        const load = size => {
            const raster = importRaster(`href="${pixel}" x="3" y="5"`, '', size);
            Object.defineProperties(raster.image, {
                naturalWidth: {value: 16},
                naturalHeight: {value: 8}
            });
            raster.image.dispatchEvent(new Event('load'));
            if (raster.visible) {
                expect([raster.width, raster.height]).toEqual([16, 8]);
                const saved = raster.exportSVG();
                expect([saved.getAttribute('width'), saved.getAttribute('height')]).toEqual(['16', '8']);
            }
            return [raster.bounds.width, raster.bounds.height, raster.position.x, raster.position.y, raster.visible];
        };
        expect(load('')).toEqual([16, 8, 11, 9, true]);
        expect(load('width="auto" height="4"')).toEqual([8, 4, 7, 7, true]);
        expect(load('width="12"')).toEqual([12, 6, 9, 8, true]);
        expect(load('width="1"')).toEqual([1, 0.5, 3.5, 5.25, true]);
        expect(load('width="0" height="8"')).toEqual([0, 8, 3, 9, false]);
    });

    test('the first undo snapshot waits for the embedded picture to be placed', async () => {
        const canvas = makeCanvas();
        canvas.maybeZoomToFit = jest.fn();
        canvas.importSvg('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20">' +
            `<image href="${pixel}" width="20" height="20"/></svg>`, 10, 10);
        const ready = canvas.recalibrateSize.mock.calls[0][0]();
        expect(canvas.props.undoSnapshot).not.toHaveBeenCalled();
        const raster = canvas.queuedSvg.getItems({class: paper.Raster})[0];
        raster.image.dispatchEvent(new Event('load'));
        await ready;
        expect(canvas.props.undoSnapshot).toHaveBeenCalledTimes(1);
        expect(raster.position.equals(CENTER)).toBe(true);
    });

    test('a late SVG image cannot replace the next costume', async () => {
        const canvas = makeCanvas();
        canvas.initializeSvg = jest.fn();
        canvas.importSvg('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20">' +
            `<image href="${pixel}" width="20" height="20"/></svg>`);
        const ready = canvas.recalibrateSize.mock.calls[0][0]();
        expect(canvas.initializeSvg).not.toHaveBeenCalled();
        const raster = canvas.queuedSvg.getItems({class: paper.Raster})[0];
        canvas.clearQueuedImport();
        raster.image.dispatchEvent(new Event('load'));
        await ready;
        expect(canvas.initializeSvg).not.toHaveBeenCalled();
    });

    test('a comma-separated viewBox places an offset drawing at its rotation center', () => {
        const canvas = makeCanvas();
        canvas.maybeZoomToFit = jest.fn();
        canvas.importSvg('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10" ' +
            'viewBox="1800,-1200,20,10"><rect x="1800" y="-1200" width="20" height="10"/></svg>', 1810, -1195);
        canvas.recalibrateSize.mock.calls[0][0]();
        const path = paper.project.activeLayer.getItems({class: paper.Path})[0];
        expect(path.position.equals(CENTER)).toBe(true);
    });

    test('an SVG import error restores Paper settings and does not create empty artwork', () => {
        const canvas = makeCanvas();
        const leftover = new paper.Path.Circle(new paper.Point(20, 20), 10);
        expect(leftover.isInserted()).toBe(true);

        expect(() => canvas.importSvg(brokenArc)).not.toThrow();

        expect(paper.settings.insertItems).toBe(true);
        expect(paper.settings.applyMatrix).toBe(true);
        expect(leftover.isInserted()).toBe(true);
        expect(canvas.recalibrateSize).not.toHaveBeenCalled();
        expect(canvas.props.onImportError).toHaveBeenCalledTimes(1);
        expect(canvas.props.undoSnapshot).not.toHaveBeenCalled();
        expect(isImportingImage()).toBe(true);
        canvas.importImage('svg', '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20">' +
            '<rect width="20" height="20" fill="red"/></svg>');
        canvas.maybeZoomToFit = jest.fn();
        canvas.recalibrateSize.mock.calls[0][0]();
        expect(canvas.props.undoSnapshot).toHaveBeenCalledTimes(1);
        expect(isImportingImage()).toBe(false);
    });

    test('a failed deferred import cannot be saved as a new costume', async () => {
        const canvas = makeCanvas();
        canvas.maybeZoomToFit = () => {
            throw new Error('Failed to place artwork');
        };
        canvas.importSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width="5" height="5"/></svg>');
        await canvas.recalibrateSize.mock.calls[0][0]();
        expect(canvas.props.onImportError).toHaveBeenCalledTimes(1);
        expect(canvas.props.undoSnapshot).not.toHaveBeenCalled();
        expect(isImportingImage()).toBe(true);
        canvas.clearQueuedImport();
        canvas.maybeZoomToFit = jest.fn();
        canvas.importImage('svg', '<svg xmlns="http://www.w3.org/2000/svg"><rect width="12" height="8"/></svg>');
        await canvas.recalibrateSize.mock.calls[1][0]();
        expect(canvas.props.undoSnapshot).toHaveBeenCalledTimes(1);
        expect(isImportingImage()).toBe(false);
    });

    test('a failed embedded picture blocks a partial snapshot only for the current costume', async () => {
        const canvas = makeCanvas();
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20">' +
            '<rect width="10" height="10"/><image href="data:image/png;base64,AAAA" width="20" height="20"/></svg>';
        canvas.importImage('svg', svg);
        const previous = canvas.queuedSvg.getItems({class: paper.Raster})[0];
        const stale = canvas.recalibrateSize.mock.calls[0][0]();
        canvas.importImage('svg', svg);
        previous.image.dispatchEvent(new Event('error'));
        await stale;
        expect(canvas.props.onImportError).not.toHaveBeenCalled();
        const current = canvas.recalibrateSize.mock.calls[1][0]();
        canvas.queuedSvg.getItems({class: paper.Raster})[0].image.dispatchEvent(new Event('error'));
        await current;
        expect(canvas.props.onImportError).toHaveBeenCalledTimes(1);
        expect(canvas.props.undoSnapshot).not.toHaveBeenCalled();
        expect(isImportingImage()).toBe(true);
        canvas.clearQueuedImport();
    });

    test('a bitmap placement error keeps writes blocked', () => {
        const canvas = makeCanvas();
        const draw = jest.spyOn(paper.Raster.prototype, 'drawImage').mockImplementation(() => {
            throw new Error('Cannot draw bitmap');
        });
        try {
            canvas.importImage('png', pixel);
            canvas.queuedImageToLoad.onload();
            expect(draw).toHaveBeenCalled();
            expect(canvas.props.onImportError).toHaveBeenCalledTimes(1);
            expect(canvas.props.undoSnapshot).not.toHaveBeenCalled();
            expect(isImportingImage()).toBe(true);
        } finally {
            draw.mockRestore();
            canvas.clearQueuedImport();
        }
    });

    test('only a pending bitmap can report an error and block editing', () => {
        const canvas = makeCanvas();
        canvas.importImage('png', 'data:image/png;base64,AAAA');
        const stale = canvas.queuedImageToLoad.onerror;
        canvas.importImage('png', 'data:image/png;base64,BBBB');
        stale();
        expect(canvas.props.onImportError).not.toHaveBeenCalled();
        canvas.queuedImageToLoad.onerror();
        expect(canvas.props.onImportError).toHaveBeenCalledTimes(1);
        expect(canvas.props.undoSnapshot).not.toHaveBeenCalled();
        expect(isImportingImage()).toBe(true);
        canvas.clearQueuedImport();
    });

    test('an SVG whose gradient inherits from a later gradient imports', () => {
        const canvas = makeCanvas();
        canvas.importSvg('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ' +
            'width="100" height="100"><defs><linearGradient id="b" xlink:href="#a"/><linearGradient id="a">' +
            '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs>' +
            '<rect width="10" height="10" fill="url(#b)"/></svg>');
        expect(canvas.recalibrateSize).toHaveBeenCalledTimes(1);
        expect(canvas.props.undoSnapshot).not.toHaveBeenCalled();
    });
});
