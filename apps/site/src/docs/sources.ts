// The markdown the site publishes (which file, which path): the one list lives in
// scripts/doc-sources.mjs, plain JavaScript, so scripts/gen-llms-txt.mjs reads it too when it writes each doc's markdown
// twin; the site's modules import it from here.
export { CHANGELOG_SOURCE, DOC_SOURCES, GUIDE_SOURCES, type DocSource } from '../../../../scripts/doc-sources.mjs'
