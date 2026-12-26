/* eslint-env jest, browser */
import {floodFill, floodFillAll} from '../../src/helper/bitmap';

const WALL = '#';
const PICTURE = [
    '..#...',
    '..#.#.',
    '###.#.',
    '....#.',
    '.####.',
    '......'
];

const context = () => {
    const width = PICTURE[0].length;
    const height = PICTURE.length;
    const data = new Uint8ClampedArray(width * height * 4);
    PICTURE.join('').split('')
        .forEach((cell, index) => data.set(cell === WALL ? [9, 9, 9, 255] : [200, 0, 0, 255], index * 4));
    return {
        canvas: {width, height},
        getImageData: (x, y, w, h) => ({data: data.slice(((y * width) + x) * 4, (((y * width) + x) * 4) + (w * h * 4))}),
        save: () => {},
        restore: () => {},
        drawImage: jest.fn()
    };
};

const filledBy = (fill, x, y) => {
    const source = context();
    const put = jest.spyOn(CanvasRenderingContext2D.prototype, 'putImageData');
    expect(fill(x, y, '#000000', source, source)).toBe(true);
    const [mask] = put.mock.calls[put.mock.calls.length - 1];
    const [, left, top] = source.drawImage.mock.calls[0];
    put.mockRestore();
    const rows = PICTURE.map(row => row.split('').map(() => ' '));
    for (let index = 0; index < mask.width * mask.height; index++) {
        if (mask.data[(index * 4) + 3]) rows[top + Math.floor(index / mask.width)][left + (index % mask.width)] = 'x';
    }
    return rows.map(row => row.join(''));
};

describe('bitmap flood fill region', () => {
    test('fills only the four-connected area, around corners and back up', () => {
        expect(filledBy(floodFill, 5, 0)).toEqual([
            '   xxx',
            '   x x',
            '   x x',
            'xxxx x',
            'x    x',
            'xxxxxx'
        ]);
    });

    test('keeps an enclosed pocket separate', () => {
        expect(filledBy(floodFill, 0, 0)).toEqual([
            'xx    ',
            'xx    ',
            '      ',
            '      ',
            '      ',
            '      '
        ]);
    });

    test('replaces every matching pixel when filling all', () => {
        expect(filledBy(floodFillAll, 0, 2)).toEqual([
            '  x   ',
            '  x x ',
            'xxx x ',
            '    x ',
            ' xxxx ',
            '      '
        ]);
    });
});
