/* eslint-env jest, browser */
import paper from '@turbowarp/paper';
import Blobbiness from '../../src/helper/blob-tools/blob';
import {setupLayers} from '../../src/helper/layer';
import Formats from '../../src/lib/format';

const circle = (x, y, radius, color) => {
    const path = new paper.Path.Circle(new paper.Point(x, y), radius);
    path.fillColor = color;
    return path;
};

describe('merging a brush stroke', () => {
    beforeEach(() => {
        paper.setup(document.createElement('canvas'));
        setupLayers(Formats.VECTOR);
    });
    afterEach(() => paper.project.remove());

    test('unites every overlapping shape of the same color and leaves the rest', () => {
        const left = circle(0, 0, 20, '#ff0000');
        const other = circle(30, 0, 20, '#0000ff');
        const right = circle(60, 0, 20, '#ff0000');
        const far = circle(500, 500, 20, '#ff0000');
        const stroke = circle(30, 0, 25, '#ff0000');

        new Blobbiness(() => {}, () => {}).mergeBrush(stroke);

        const items = paper.project.activeLayer.children;
        expect(items).toHaveLength(3);
        expect(items[1].bounds.left).toBeCloseTo(-20);
        expect(items[1].bounds.right).toBeCloseTo(80);
        expect(items[0]).toBe(other);
        expect(items[2]).toBe(far);
        expect(left.isInserted()).toBe(false);
        expect(right.isInserted()).toBe(false);
    });
});
