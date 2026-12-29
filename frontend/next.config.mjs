/** Exported as static files. The Go server hosts them at "/", and GitHub Pages under BASE_PATH. */
export default { output: "export", basePath: process.env.BASE_PATH ?? "", devIndicators: false, turbopack: { root: import.meta.dirname } };
