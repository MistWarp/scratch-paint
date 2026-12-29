/* eslint-env jest, browser */
import paper from '@turbowarp/paper';
import {getRaster, setupLayers} from '../../src/helper/layer';
import {performRedo, performSnapshot, performUndo} from '../../src/helper/undo';
import Formats from '../../src/lib/format';
import {isImportingImage, setImportingImage} from '../../src/lib/tw-is-importing-image';

const pixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));
const finishLoading = raster => {
    Object.defineProperty(raster, 'loaded', {value: true});
    raster.emit('load');
};

describe('undoing a vector edit with embedded pictures', () => {
    const stack = [];
    beforeEach(() => {
        paper.setup(document.createElement('canvas'));
        setupLayers(Formats.VECTOR);
        const group = new paper.Group([new paper.Raster(pixel), new paper.Raster(pixel)]);
        performSnapshot(entry => stack.push(entry), Formats.VECTOR);
        group.translate(10, 20);
        performSnapshot(entry => stack.push(entry), Formats.VECTOR);
    });
    afterEach(() => {
        paper.project.remove();
        stack.length = 0;
    });

    test('a failed layer restore cannot advance undo history or write the cleared canvas', async () => {
        const dispatch = jest.fn();
        const update = jest.fn();
        const fail = jest.fn();
        let blocked;
        const read = jest.spyOn(paper.project, 'importJSON').mockImplementation(() => {
            blocked = isImportingImage();
            throw new Error('Invalid undo entry');
        });
        try {
            performUndo({stack, pointer: 1}, dispatch, jest.fn(), update, fail);
            await nextTask();
            expect(blocked).toBe(true);
            expect(fail).toHaveBeenCalledTimes(1);
            expect(dispatch).not.toHaveBeenCalled();
            expect(update).not.toHaveBeenCalled();
        } finally {
            read.mockRestore();
        }
    });

    test('waits for both images even if the bitmap layer loads first', async () => {
        const update = jest.fn();
        performUndo({stack, pointer: 1}, jest.fn(), jest.fn(), update);
        const images = paper.project.activeLayer.getItems({class: paper.Raster});
        expect(images).toHaveLength(2);
        finishLoading(getRaster());
        await nextTask();
        expect(update).not.toHaveBeenCalled();
        finishLoading(images[1]);
        await nextTask();
        expect(update).not.toHaveBeenCalled();
        finishLoading(images[0]);
        await nextTask();
        expect(update).toHaveBeenCalledTimes(1);
        expect(update).toHaveBeenCalledWith(true);
    });

    test('a failed picture during undo blocks saving an incomplete drawing', async () => {
        const update = jest.fn();
        const fail = jest.fn();
        performUndo({stack, pointer: 1}, jest.fn(), jest.fn(), update, fail);
        expect(isImportingImage()).toBe(true);
        const images = paper.project.activeLayer.getItems({class: paper.Raster});
        finishLoading(getRaster());
        images[1].emit('error');
        finishLoading(images[0]);
        await nextTask();
        expect(fail).toHaveBeenCalledTimes(1);
        expect(update).not.toHaveBeenCalled();
    });

    test('a late undo error cannot interrupt a newer import', async () => {
        const update = jest.fn();
        const fail = jest.fn();
        performUndo({stack, pointer: 1}, jest.fn(), jest.fn(), update, fail);
        const images = paper.project.activeLayer.getItems({class: paper.Raster});
        setImportingImage(true);
        finishLoading(getRaster());
        images[1].emit('error');
        finishLoading(images[0]);
        await nextTask();
        expect(isImportingImage()).toBe(true);
        expect(fail).not.toHaveBeenCalled();
        expect(update).not.toHaveBeenCalled();
        setImportingImage(false);
    });

    test('a raster without a source does not block the rest of the drawing', async () => {
        const update = jest.fn();
        const addEmptyRaster = () => paper.project.activeLayer.addChild(new paper.Raster());
        performUndo({stack, pointer: 1}, jest.fn(), addEmptyRaster, update);
        const images = paper.project.activeLayer.getItems({class: paper.Raster});
        finishLoading(getRaster());
        finishLoading(images[1]);
        await nextTask();
        expect(update).not.toHaveBeenCalled();
        finishLoading(images[0]);
        await nextTask();
        expect(update).toHaveBeenCalledTimes(1);
    });

    test('cached images need no second load event and save after undo dispatches', async () => {
        const update = jest.fn();
        const dispatch = jest.fn();
        const markCached = () => paper.project.getItems({class: paper.Raster}).forEach(finishLoading);
        performUndo({stack, pointer: 1}, dispatch, markCached, update);
        expect(dispatch).toHaveBeenCalledWith(Formats.VECTOR_SKIP_CONVERT);
        expect(update).not.toHaveBeenCalled();
        await nextTask();
        expect(update).toHaveBeenCalledTimes(1);
    });

    test('an unfinished undo cannot save over a newer redo', async () => {
        const undo = jest.fn();
        const redo = jest.fn();
        performUndo({stack, pointer: 1}, jest.fn(), jest.fn(), undo);
        const previous = paper.project.activeLayer.getItems({class: paper.Raster});
        finishLoading(getRaster());
        performRedo({stack, pointer: 0}, jest.fn(), jest.fn(), redo);
        paper.project.activeLayer.getItems({class: paper.Raster}).forEach(finishLoading);
        await nextTask();
        expect(redo).not.toHaveBeenCalled();
        finishLoading(getRaster());
        previous.forEach(finishLoading);
        await nextTask();
        expect(undo).not.toHaveBeenCalled();
        expect(redo).toHaveBeenCalledTimes(1);
    });
});

test('bitmap history never saves a failed bitmap as an empty costume', async () => {
    paper.setup(document.createElement('canvas'));
    setupLayers(Formats.BITMAP);
    try {
        const stack = [];
        const update = jest.fn();
        const startDecoding = () => {
            getRaster().source = pixel;
            expect(getRaster().loaded).toBe(false);
        };
        performSnapshot(entry => stack.push(entry), Formats.BITMAP);
        performSnapshot(entry => stack.push(entry), Formats.BITMAP);
        performUndo({stack, pointer: 1}, jest.fn(), startDecoding, update);
        getRaster().emit('error');
        await nextTask();
        expect(update).not.toHaveBeenCalled();
        performRedo({stack, pointer: 0}, jest.fn(), startDecoding, update);
        finishLoading(getRaster());
        await nextTask();
        expect(update).toHaveBeenCalledTimes(1);
    } finally {
        paper.project.remove();
    }
});
