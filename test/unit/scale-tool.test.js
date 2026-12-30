/* eslint-env jest, browser */
import paper from '@turbowarp/paper';
import {createCanvas, getGuideLayer} from '../../src/helper/layer';
import ScaleTool from '../../src/helper/selection-tools/scale-tool';
import Modes from '../../src/lib/modes';

beforeEach(() => {
    paper.setup(document.createElement('canvas'));
    paper.project.activeLayer.data.isPaintingLayer = true;
});
afterEach(() => paper.project.remove());

const start = (index, item = new paper.Path.Rectangle(new paper.Rectangle(40, 40, 80, 60))) => {
    const update = jest.fn();
    const tool = new ScaleTool(item instanceof paper.Raster ? Modes.BIT_SELECT : Modes.SELECT, update);
    const anchor = new paper.Path.Rectangle(item.bounds.center.subtract(3, 3), new paper.Size(6, 6));
    const bounds = new paper.Group([new paper.Path.Rectangle(item.bounds), anchor]);
    bounds.selectionAnchor = anchor;
    bounds.parent = getGuideLayer();
    tool.onMouseDown({item: {data: {index}}}, bounds, [item]);
    const down = tool.corner.add(2, -1);
    let lastPoint = down;
    const drag = (x, y, modifiers) => {
        const point = down.add(x, y);
        tool.onMouseDrag({point, lastPoint, modifiers});
        lastPoint = point;
    };
    return {tool, item, anchor, update, drag};
};

const expectVertices = (path, expected) => {
    expect(path.segments).toHaveLength(expected.length);
    path.segments.forEach(({point}, index) => {
        expect(point.x).toBeCloseTo(expected[index][0]);
        expect(point.y).toBeCloseTo(expected[index][1]);
    });
};

test('each side moves along its edge from the grab point and fixes the opposite edge', () => {
    for (const [index, expected] of [
        [1, [[40, 115], [40, 55], [120, 40], [120, 100]]],
        [3, [[40, 100], [60, 40], [140, 40], [120, 100]]],
        [5, [[40, 100], [40, 40], [120, 55], [120, 115]]],
        [7, [[60, 100], [40, 40], [120, 40], [140, 100]]]
    ]) {
        const {tool, item, anchor, update, drag} = start(index);
        drag(4, 3, {control: true});
        drag(20, 15, {control: true});
        expect(anchor.bounds.width).toBeCloseTo(6);
        expect(anchor.bounds.height).toBeCloseTo(6);
        expect(update).not.toHaveBeenCalled();
        tool.onMouseUp();
        tool.onMouseUp();
        expect(update).toHaveBeenCalledTimes(1);
        expect(item.parent).toBe(paper.project.activeLayer);
        expectVertices(item, expected);
    }
});

test('changing modifiers during a drag uses the original geometry and the entire drag', () => {
    const {item, drag, tool} = start(3);
    drag(10, 15, {alt: true});
    drag(15, 22, {command: true});
    expectVertices(item, [[40, 100], [55, 40], [135, 40], [120, 100]]);
    drag(20, 25, {meta: true, alt: true});
    expectVertices(item, [[20, 100], [60, 40], [140, 40], [100, 100]]);
    drag(25, 30, {});
    expectVertices(item, [[40, 100], [40, 70], [120, 70], [120, 100]]);
    drag(0, 0, {control: true});
    tool.onMouseUp();
    expectVertices(item, [[40, 100], [40, 40], [120, 40], [120, 100]]);
});

test('corner drags still resize proportionally and Shift unlocks the aspect ratio', () => {
    const {item, drag} = start(6);
    drag(40, 15, {control: true});
    expect(item.bounds.width).toBeCloseTo(120);
    expect(item.bounds.height).toBeCloseTo(90);
    drag(40, 15, {control: true, shift: true});
    expect(item.bounds.width).toBeCloseTo(120);
    expect(item.bounds.height).toBeCloseTo(75);
});

test('resizing straight lines skips corner snapping on collapsed axes', () => {
    for (const [x, y] of [[80, 0], [0, 80]]) {
        const line = new paper.Path.Line(new paper.Point(40, 40), new paper.Point(40 + x, 40 + y));
        const {tool, drag} = start(6, line);
        tool.snapScale = jest.fn();
        drag(-x / 2, -y / 2, {});
        tool.onMouseUp();
        expect(tool.snapScale).not.toHaveBeenCalled();
        expectVertices(line, [[40, 40], [40 + (x / 2), 40 + (y / 2)]]);
    }
});

test('bitmap selections keep an invertible centered shear without invoking resize snapping', () => {
    const raster = new paper.Raster(createCanvas(80, 60));
    raster.position = new paper.Point(80, 70);
    const {tool, drag} = start(5, raster);
    tool.snapScale = jest.fn();
    tool.clearScaleGuides = jest.fn();
    drag(25, 20, {control: true, alt: true});
    expect(tool.snapScale).not.toHaveBeenCalled();
    expect(tool.clearScaleGuides).toHaveBeenCalled();
    tool.onMouseUp();
    expect(raster.matrix.isInvertible()).toBe(true);
    expect(raster.matrix.b).toBeCloseTo(0.5);
    expect(raster.matrix.c).toBe(0);
    expect(raster.position.equals(new paper.Point(80, 70))).toBe(true);
});
