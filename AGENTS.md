# MistWarp paint

React 16 and Redux inside scratch-gui. Put paper.js tool behaviour, selection, style and bitmap/vector conversion in `src/helper/`. Use `src/containers/` for connected modes and canvas, `src/components/` for presentation, `src/reducers/` for state and `src/playground/` for standalone development.

## Verify

- Install with `npm ci --legacy-peer-deps`. Lint touched files only because `npm run lint` auto-fixes existing issues. `npm test` covers unit tests and the production build. Set `NODE_OPTIONS=--openssl-legacy-provider` on Node 17+. Run `npm run check:conventions`. No code comments or em dashes.
- To test integration place this checkout beside scratch-gui and run `pnpm run link` there. The host owns focus and shortcuts. Never assume global listeners have paint focus.
- Check edited bitmap and vector costumes through save, reload and rendering. Exercise pointer changes on mouse and phone touch including pinch, rotation and tap. Attach screenshots for visible changes and recordings for interaction.

## Pull requests

Open against this fork with `gh pr create -R MistWarp/scratch-paint --base develop`. Keep commits and PRs free of tool attribution. Keep READMEs brief and put documentation in [MistWarp/docs](https://mistwarp.org/docs/).
