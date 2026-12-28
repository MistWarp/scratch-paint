import React from 'react';
import {defineMessages, intlShape} from 'react-intl';
import {Layers, SlidersHorizontal, X} from 'lucide-react';
import PaintHost from '../../lib/paint-host';
import showOnionGuides from '../../helper/onion-guides';
import styles from './onion-controls.css';

const messages = defineMessages({
    toggle: {id: 'onion-skinning/toggle',
        defaultMessage: 'Toggle onion skinning',
        description: 'Costume guides: toggle'},
    settings: {id: 'onion-skinning/settings',
        defaultMessage: 'Onion skinning settings',
        description: 'Costume guides: settings'},
    previous: {id: 'onion-skinning/previous',
        defaultMessage: 'Previous costumes',
        description: 'Costume guides: previous'},
    next: {id: 'onion-skinning/next',
        defaultMessage: 'Next costumes',
        description: 'Costume guides: next'},
    opacity: {id: 'onion-skinning/opacity',
        defaultMessage: 'Opacity (%)',
        description: 'Costume guides: opacity'},
    opacityStep: {id: 'onion-skinning/opacityStep',
        defaultMessage: 'Opacity step (%)',
        description: 'Costume guides: opacityStep'},
    mode: {id: 'onion-skinning/mode',
        defaultMessage: 'Colors',
        description: 'Costume guides: mode'},
    merge: {id: 'onion-skinning/merge',
        defaultMessage: 'Original',
        description: 'Costume guides: merge'},
    tint: {id: 'onion-skinning/tint',
        defaultMessage: 'Tint',
        description: 'Costume guides: tint'},
    beforeTint: {id: 'onion-skinning/beforeTint',
        defaultMessage: 'Previous tint',
        description: 'Costume guides: beforeTint'},
    afterTint: {id: 'onion-skinning/afterTint',
        defaultMessage: 'Next tint',
        description: 'Costume guides: afterTint'},
    layering: {id: 'onion-skinning/layering',
        defaultMessage: 'Position',
        description: 'Costume guides: layering'},
    front: {id: 'onion-skinning/front',
        defaultMessage: 'Front',
        description: 'Costume guides: front'},
    behind: {id: 'onion-skinning/behind',
        defaultMessage: 'Behind',
        description: 'Costume guides: behind'},
    default: {id: 'onion-skinning/default',
        defaultMessage: 'Show guides by default',
        description: 'Costume guides: default'},
    close: {id: 'onion-skinning/close',
        defaultMessage: 'Close',
        description: 'Costume guides: close'},
    loading: {id: 'onion-skinning/loading',
        defaultMessage: 'Loading neighboring costumes…',
        description: 'Costume guides: loading'},
    empty: {id: 'onion-skinning/empty',
        defaultMessage: 'No neighboring costumes to show',
        description: 'Costume guides: empty'},
    failed: {id: 'onion-skinning/failed',
        defaultMessage: 'Some costume guides could not load',
        description: 'Costume guides: failed'}
});

const OnionControls = ({intl}) => {
    const host = React.useContext(PaintHost);
    const [open, setOpen] = React.useState(false);
    const [status, report] = React.useState('');
    const [, refresh] = React.useReducer(value => value + 1, 0);
    const root = React.useRef(null);
    const trigger = React.useRef(null);
    const source = host && host.onion;
    const settings = source && source.get();
    const text = key => intl.formatMessage(messages[key]);
    React.useLayoutEffect(() => {
        if (source) return source.subscribe(refresh);
    }, [source]);
    React.useLayoutEffect(() => {
        if (source) return showOnionGuides(source, settings, report);
    }, [source, settings]);
    React.useEffect(() => {
        if (!open) return;
        const outside = event => {
            if (root.current && !root.current.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('focusin', outside);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('focusin', outside);
        };
    }, [open]);
    React.useLayoutEffect(() => {
        if (!root.current || (!open && !status)) return;
        const anchor = root.current;
        const editor = anchor.closest('[data-paint-theme]');
        const position = () => {
            const area = editor.getBoundingClientRect();
            const button = anchor.getBoundingClientRect();
            const width = Math.min(285, area.width - 16);
            const start = editor.dir === 'rtl' ? button.left : button.right - width;
            const left = Math.max(area.left + 8, Math.min(area.right - width - 8, start));
            anchor.style.setProperty('--guide-left', `${left - button.left}px`);
            anchor.style.setProperty('--guide-width', `${width}px`);
            anchor.style.setProperty('--guide-height', `${button.top - Math.max(0, area.top) - 16}px`);
        };
        position();
        const observer = new ResizeObserver(position);
        observer.observe(editor);
        observer.observe(anchor);
        return () => observer.disconnect();
    }, [open, status, source]);
    const toggle = React.useCallback(() => source.set({enabled: !source.get().enabled}), [source]);
    const configure = React.useCallback(() => setOpen(value => !value), []);
    const change = React.useCallback(event => {
        const {name, type, value, checked, validity} = event.currentTarget;
        if (type === 'number') {
            if (validity.valid && value !== '') source.set({[name]: Number(value)});
        } else {
            source.set({[name]: type === 'checkbox' ? checked : value});
        }
    }, [source]);
    const restore = React.useCallback(event => {
        event.target.value = source.get()[event.target.name];
    }, [source]);
    const close = React.useCallback(() => {
        setOpen(false);
        trigger.current.focus();
    }, []);
    const keyDown = React.useCallback(event => {
        if (open && event.key === 'Escape') {
            event.stopPropagation();
            close();
        }
    }, [open, close]);
    if (!source) return null;
    const choices = (name, values) => (
        <div className={styles.row}>
            {text(name)}
            <div>
                {values.map(value => (
                    <button
                        aria-pressed={settings[name] === value}
                        key={value}
                        type="button"
                        name={name}
                        value={value}
                        onClick={change}
                    >{text(value)}</button>
                ))}
            </div>
        </div>
    );
    return (
        <div
            className={styles.controls}
            ref={root}
            onKeyDown={keyDown}
        >
            <button
                aria-label={text('toggle')}
                aria-pressed={settings.enabled}
                title={text('toggle')}
                type="button"
                onClick={toggle}
            ><Layers size={18} /></button>
            <button
                aria-expanded={open}
                aria-label={text('settings')}
                ref={trigger}
                title={text('settings')}
                type="button"
                onClick={configure}
            ><SlidersHorizontal size={17} /></button>
            {status && !open ? <span
                className={styles.notice}
                role="status"
            >{text(status)}</span> : null}
            {open ? (
                <div
                    aria-label={text('settings')}
                    className={styles.panel}
                    role="group"
                >
                    <div className={styles.row}>
                        <strong>{text('settings')}</strong>
                        <button
                            aria-label={text('close')}
                            type="button"
                            onClick={close}
                        ><X size={16} /></button>
                    </div>
                    {['previous', 'next', 'opacity', 'opacityStep'].map(name => (
                        <label
                            className={styles.row}
                            key={name}
                        >
                            {text(name)}
                            <input
                                defaultValue={settings[name]}
                                max={100}
                                min={0}
                                type="number"
                                name={name}
                                onBlur={restore}
                                onChange={change}
                            />
                        </label>
                    ))}
                    {choices('layering', ['behind', 'front'])}
                    {choices('mode', ['merge', 'tint'])}
                    {settings.mode === 'tint' && ['beforeTint', 'afterTint'].map(name => (
                        <label
                            className={styles.row}
                            key={name}
                        >
                            {text(name)}
                            <input
                                type="color"
                                value={settings[name]}
                                name={name}
                                onChange={change}
                            />
                        </label>
                    ))}
                    <label className={styles.row}>
                        {text('default')}
                        <input
                            checked={settings.default}
                            type="checkbox"
                            name="default"
                            onChange={change}
                        />
                    </label>
                    {status ? <div role="status">{text(status)}</div> : null}
                </div>
            ) : null}
        </div>
    );
};

OnionControls.propTypes = {intl: intlShape.isRequired};
export default OnionControls;
