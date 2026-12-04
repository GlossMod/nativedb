interface IParams {
  type: string
  name: string
}

interface INative {
  return_type: string
  name: string
  comment: string
  params: IParams[]
  unused?: boolean
  variadic?: boolean
  jhash?: string
  gta_hash?: string
  old_names?: string[]
  build?: string
  handler_rva?: string
  argument_cells?: number
  result_cells?: number
  parameter_cells?: number[]
  name_confidence?: string
}

type INatives = Record<string, Record<string, INative>>
