import paper from '@turbowarp/paper';
import {getBackgroundGuideLayer, setupLayers} from '../../src/helper/layer';
import {ART_BOARD_BOUNDS, CENTER, MAX_WORKSPACE_BOUNDS, resizeView} from '../../src/helper/view';
import Formats from '../../src/lib/format';

const TILE = 8;

const stageSizes = [[480, 360], [940, 620], [640, 360], [1920, 1080], [481, 361], [333, 217]];

const roundedBounds = ({x, y, width, height}) => [x, y, width, height].map(value => Number(value.toFixed(6)));

const expectCornerAtCenter = (background, label) => {
    const tiles = background.children[1];
    const inTile = (dx, dy) => tiles.contains(
        background.globalToLocal(CENTER.add(new paper.Point(dx * TILE, dy * TILE))));
    for (const offset of [0.05, 0.5, 0.95]) {
        const quadrants = [
            inTile(-offset, -offset),
            inTile(offset, -offset),
            inTile(offset, offset),
            inTile(-offset, offset)
        ];
        expect([label, offset, quadrants]).toEqual([
            label, offset, [quadrants[0], !quadrants[0], quadrants[0], !quadrants[0]]
        ]);
    }
};

describe('checkerboard alignment', () => {
    afterEach(() => {
        paper.project.remove();
        resizeView(480, 360);
    });

    stageSizes.forEach(([width, height]) => test(`tile corners meet at center on ${width}x${height}`, () => {
        resizeView(width, height);
        paper.setup(document.createElement('canvas'));
        setupLayers(Formats.VECTOR);
        const layer = getBackgroundGuideLayer();
        const vector = layer.vectorBackground.children[1];
        const bitmap = layer.bitmapBackground;

        expectCornerAtCenter(vector, 'vector');
        expectCornerAtCenter(bitmap, 'bitmap');
        expect(layer.dragCrosshair.position.getDistance(CENTER)).toBeCloseTo(0);

        expect(roundedBounds(vector.bounds)).toEqual(roundedBounds(MAX_WORKSPACE_BOUNDS));
        expect(roundedBounds(bitmap.bounds)).toEqual(roundedBounds(ART_BOARD_BOUNDS));
        for (const [background, bounds] of [[vector, MAX_WORKSPACE_BOUNDS], [bitmap, ART_BOARD_BOUNDS]]) {
            const tiles = background.children[1].bounds;
            expect(tiles.width * TILE).toBeGreaterThanOrEqual(bounds.width);
            expect(tiles.height * TILE).toBeGreaterThanOrEqual(bounds.height);
        }
    }));
});
