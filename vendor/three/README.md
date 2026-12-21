three.js r188 (npm `three@0.188.0`, MIT, see LICENSE).

The npm package no longer ships a minified build, so `three.module.min.js` was
produced from `build/three.module.js` (+ its `three.core.js`) with:

    esbuild build/three.module.js --bundle --format=esm --minify --legal-comments=inline

It is one self-contained ES module (no sibling imports).

`addons/` holds unmodified copies of `examples/jsm/loaders/GLTFLoader.js`,
`examples/jsm/utils/BufferGeometryUtils.js` and `examples/jsm/utils/SkeletonUtils.js`
from the same npm package (MIT, see LICENSE). The only change: `from 'three'`
was rewritten to `from '../../three.module.min.js'`.
