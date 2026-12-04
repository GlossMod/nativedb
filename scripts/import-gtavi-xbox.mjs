import { readFile, writeFile } from 'node:fs/promises'

// The SDK also defines snapshot helpers. Only shvi::natives contains the database.
const directory = new URL('../public/data/GTAVI-Xbox/', import.meta.url)
const header = await readFile(new URL('natives.h', directory), 'utf8')
const catalog = header.split(/^namespace shvi::natives\s*\{/m)[1]
const expected = Number(catalog?.match(/\bnative_count\s*=\s*(\d+);/)?.[1])
if (!expected) throw new Error('Missing SDK native catalog or native_count')

const database = Object.create(null)
const hashes = new Set()
const groups = /^    namespace ([A-Z][A-Z0-9_]*)\s*\{([\s\S]*?)^    \} \/\/ namespace \1\s*$/gm
const declaration = /inline constexpr Native<([^()]+)\(([^()]*)\)> (\w+)\{\s*(0x[\dA-F]{16})ULL, (0x[\dA-F]{8})u, (\d+), (\d+), NameConfidence::(\w+), \{([\d, ]*)\}\};/g

function parseParameter(text) {
  const match = /^([\w:]+(?:<\d+>)?)\s+(\*?)\s*(arg_\w+)$/.exec(text.trim())
  if (!match) throw new Error(`Unrecognized SDK parameter: ${text}`)
  return { type: match[1] + match[2], name: match[3] }
}

for (const [, namespace, body] of catalog.matchAll(groups)) {
  if (database[namespace]) throw new Error(`Repeated namespace ${namespace}`)
  const entries = Object.create(null)
  for (const [, result, parameters, name, hash, rva, args, returns, confidence, widths] of body.matchAll(declaration)) {
    if (hashes.has(hash)) throw new Error(`Repeated native hash ${hash}`)
    hashes.add(hash)
    const params = parameters ? parameters.split(',').map(parseParameter) : []
    const cells = widths ? widths.split(',').map(Number) : []
    if (params.length !== cells.length || cells.reduce((sum, n) => sum + n, 0) !== Number(args)) {
      throw new Error(`Inconsistent parameter layout for ${namespace}::${name}`)
    }
    entries[hash] = {
      name, comment: '', params, return_type: result,
      handler_rva: rva, argument_cells: Number(args), result_cells: Number(returns),
      name_confidence: confidence, parameter_cells: cells,
    }
  }
  database[namespace] = entries
}
if (hashes.size !== expected || hashes.size !== [...catalog.matchAll(/inline constexpr Native</g)].length) {
  throw new Error(`Parsed ${hashes.size} native declarations, SDK declares ${expected}`)
}
await writeFile(new URL('natives.json', directory), JSON.stringify(database, null, 4) + '\n')
console.log(`Imported ${hashes.size} natives across ${Object.keys(database).length} namespaces.`)
