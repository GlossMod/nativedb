interface NativeSignatureFields {
  name: string
  return_type: string
  params: { type: string; name: string }[]
  variadic?: boolean
}

/** Keep the document metadata and the static declaration consistent, including ellipsis parameters. */
export function nativeSignature(native: NativeSignatureFields) {
  const params = native.params.map((param) => [param.type, param.name].filter(Boolean).join(' '))
  if (native.variadic && !params.includes('...')) params.push('...')
  return native.return_type + ' ' + native.name + '(' + params.join(', ') + ')'
}
