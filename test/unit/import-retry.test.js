/* eslint-env jest, browser */
import React from 'react';
import {shallow} from 'enzyme';
import PaintEditorWrapper from '../../src/containers/tw-paint-editor-wrapper.jsx';
import {isImportingImage, setImportingImage} from '../../src/lib/tw-is-importing-image';

jest.mock('../../src/containers/paint-editor.jsx', () => 'PaintEditor');

const Editor = PaintEditorWrapper.WrappedComponent;
const fail = wrapper => wrapper.find('PaintEditor').prop('onImportError')();

afterEach(() => setImportingImage(false));

test('retry after a failed undo asks the host for the last saved edit', () => {
    const onClearUndo = jest.fn();
    const paintHost = {refreshImage: jest.fn()};
    const wrapper = shallow(React.createElement(Editor, {image: 'old', imageId: 'one', paintHost, onClearUndo}));
    fail(wrapper);
    expect(isImportingImage()).toBe(true);
    paintHost.refreshImage.mockImplementation(() => wrapper.setProps({image: 'edited'}));
    wrapper.find('button').simulate('click');
    expect(wrapper.find('PaintEditor').prop('image')).toBe('edited');
});

test('a failed import unmounts the tools until retry and keeps the original source', () => {
    const onClearUndo = jest.fn();
    const wrapper = shallow(React.createElement(Editor, {image: 'original', imageId: 'one', onClearUndo}));
    fail(wrapper);
    expect(onClearUndo).toHaveBeenCalledTimes(1);
    expect(wrapper.find('PaintEditor')).toHaveLength(0);
    expect(wrapper.find('[role="alert"]')).toHaveLength(1);
    wrapper.setProps({image: 'original'});
    expect(wrapper.find('PaintEditor')).toHaveLength(0);
    wrapper.find('button').simulate('click');
    expect(wrapper.find('PaintEditor').prop('image')).toBe('original');
});

test('another costume can open after a failure, even if it has the same source', () => {
    const onClearUndo = jest.fn();
    const wrapper = shallow(React.createElement(Editor, {image: 'original', imageId: 'one', onClearUndo}));
    fail(wrapper);
    expect(onClearUndo).toHaveBeenCalledTimes(1);
    wrapper.setProps({imageId: 'two'});
    expect(wrapper.find('PaintEditor').prop('imageId')).toBe('two');
    fail(wrapper);
    wrapper.setProps({image: 'reloaded'});
    expect(wrapper.find('PaintEditor').prop('image')).toBe('reloaded');
});
