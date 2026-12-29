/** The Go server hosts the exported site, so the game runs as one process on one port. */
export default { output: "export", devIndicators: false, turbopack: { root: import.meta.dirname } };
