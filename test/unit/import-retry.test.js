/* eslint-env jest, browser */
import React from 'react';
import {shallow} from 'enzyme';
import PaintEditorWrapper from '../../src/containers/tw-paint-editor-wrapper.jsx';

jest.mock('../../src/containers/paint-editor.jsx', () => 'PaintEditor');

const Editor = PaintEditorWrapper.WrappedComponent;
const fail = wrapper => wrapper.find('PaintEditor').prop('onImportError')();

test('a failed import unmounts the tools until retry and keeps the original source', () => {
    const wrapper = shallow(React.createElement(Editor, {image: 'original', imageId: 'one'}));
    fail(wrapper);
    expect(wrapper.find('PaintEditor')).toHaveLength(0);
    expect(wrapper.find('[role="alert"]')).toHaveLength(1);
    wrapper.setProps({image: 'original'});
    expect(wrapper.find('PaintEditor')).toHaveLength(0);
    wrapper.find('button').simulate('click');
    expect(wrapper.find('PaintEditor').prop('image')).toBe('original');
});

test('another costume can open after a failure, even if it has the same source', () => {
    const wrapper = shallow(React.createElement(Editor, {image: 'original', imageId: 'one'}));
    fail(wrapper);
    wrapper.setProps({imageId: 'two'});
    expect(wrapper.find('PaintEditor').prop('imageId')).toBe('two');
    fail(wrapper);
    wrapper.setProps({image: 'reloaded'});
    expect(wrapper.find('PaintEditor').prop('image')).toBe('reloaded');
});
