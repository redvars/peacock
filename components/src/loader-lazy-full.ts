// The lazy loader with shipped icons: loader-lazy.js, with Material Symbols from dist/icons/
// instead of cdn.jsdelivr.net, as loader-full.js is to loader.js. shipped-icons.js comes first,
// so no icon is fetched before the base is set.
import './shipped-icons.js';

export * from './loader-lazy.js';
