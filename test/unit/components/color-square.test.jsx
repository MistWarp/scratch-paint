/* eslint-env jest, browser */
import React from 'react';
import {mount} from 'enzyme';
import ColorSquare from '../../../src/components/color-picker/color-square.jsx';

const sample = () => {
    const onChange = jest.fn();
    const picker = mount(React.createElement(ColorSquare, {saturation: 20, brightness: 80, hue: 20, onChange}));
    const surface = picker.getDOMNode();
    surface.setPointerCapture = jest.fn();
    surface.getBoundingClientRect = () => ({left: 10, bottom: 220, width: 200, height: 200});
    const send = (kind, props) => picker.simulate(kind, {button: 0, pointerId: 1, ...props});
    return {onChange, send, surface};
};

test('pointer capture keeps changes in range and stops on cancellation', () => {
    const {send, onChange, surface} = sample();
    send('pointerdown', {clientX: 110, clientY: 70});
    expect(surface.setPointerCapture).toHaveBeenCalledWith(1);
    expect(onChange).toHaveBeenCalledWith({saturation: 50, brightness: 75});
    send('pointermove', {clientX: 250, clientY: 300});
    expect(onChange).toHaveBeenLastCalledWith({saturation: 100, brightness: 0});
    send('pointercancel');
    send('pointermove', {clientX: 90, clientY: 170});
    expect(onChange).toHaveBeenCalledTimes(2);
});

test('Shift holds the less changed axis at the starting value', () => {
    const {send, onChange} = sample();
    send('pointerdown', {shiftKey: true, clientX: 170, clientY: 70});
    expect(onChange).toHaveBeenCalledWith({saturation: 80, brightness: 80});
    send('pointermove', {shiftKey: true, clientX: 80, clientY: 180});
    expect(onChange).toHaveBeenLastCalledWith({saturation: 20, brightness: 20});
    send('pointermove', {pointerId: 2});
    send('pointerup');
    send('pointermove', {clientX: 10, clientY: 220});
    expect(onChange).toHaveBeenCalledTimes(2);
});
