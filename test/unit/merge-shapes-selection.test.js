/* eslint-env jest, browser */
import paper from '@turbowarp/paper';
import {ModeTools} from '../../src/containers/mode-tools.jsx';
import {setupLayers} from '../../src/helper/layer';
import {getSelectedLeafItems, setItemSelection} from '../../src/helper/selection';
import Formats from '../../src/lib/format';

const makeModeTools = () => {
    const calls = [];
    const tools = new ModeTools({
        format: Formats.VECTOR,
        setSelectedItems: jest.fn(format => calls.push(['setSelectedItems', format, getSelectedLeafItems()])),
        onUpdateImage: jest.fn(() => calls.push(['onUpdateImage']))
    });
    return {tools, calls};
};

describe('merging shapes', () => {
    beforeEach(() => {
        paper.setup(document.createElement('canvas'));
        setupLayers(Formats.VECTOR);
    });
    afterEach(() => paper.project.remove());

    test('reports the merged shape as the selection before saving the image', async () => {
        const square = new paper.Path.Rectangle(new paper.Rectangle(0, 0, 40, 40));
        square.fillColor = '#9966ff';
        const line = new paper.Path.Line(new paper.Point(20, 20), new paper.Point(120, 120));
        line.strokeColor = '#000000';
        setItemSelection(square, true);
        setItemSelection(line, true);
        const {tools, calls} = makeModeTools();

        await tools.handleMergeShape();

        expect(calls.map(call => call[0])).toEqual(['setSelectedItems', 'onUpdateImage']);
        const [, format, selected] = calls[0];
        expect(format).toBe(Formats.VECTOR);
        expect(selected).toHaveLength(1);
        expect(selected[0].isInserted()).toBe(true);
        expect(square.isInserted()).toBe(false);
        expect(line.isInserted()).toBe(false);
        expect(selected[0].bounds.width).toBeCloseTo(40);
        expect(selected[0].bounds.height).toBeCloseTo(40);
    });

    test('leaves the selection alone when fewer than two shapes are selected', async () => {
        const square = new paper.Path.Rectangle(new paper.Rectangle(0, 0, 40, 40));
        setItemSelection(square, true);
        const {tools, calls} = makeModeTools();

        await tools.handleMergeShape();

        expect(calls).toEqual([]);
        expect(square.isInserted()).toBe(true);
    });
});
