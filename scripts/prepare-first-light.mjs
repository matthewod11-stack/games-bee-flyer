import { prepare } from './first-light.mjs'
if (process.argv.length !== 3) throw Error('Pass a directory containing the eight exported game assets')
await prepare(process.argv[2], 'public/assets/first-light')
