// How to install the package, for Home and Get started: the command, the npm page, and the peer and Node ranges read
// from package.json at build time, so the pages never drift from what npm enforces.
import { engines, homepage, peerDependencies } from '../../../package.json'

export const INSTALL = 'npm install @munero/brickyard'
export const NPM_PAGE = 'https://www.npmjs.com/package/@munero/brickyard'
export const PEERS: { readonly react: string; readonly 'react-dom': string } = peerDependencies
export const NODE: string = engines.node
/** The address an AI agent is given. */
export const AGENT_FILE = `${homepage}llms.txt`
