export type FieldType = 'text' | 'number' | 'select'
export type Field = { id: string; label: string; type: FieldType; required: boolean; options?: string[] }
export type FormValues = Record<string, string | number>

export function validateSchema(input: unknown): string[] {
  if (!Array.isArray(input) || input.length > 30) return ['字段必须是数组，最多 30 个。']
  const errors: string[] = []
  const ids = new Set<string>()
  for (const field of input) {
    if (typeof field !== 'object' || field === null || typeof field.id !== 'string' || !/^[a-z][a-z0-9_-]{0,39}$/i.test(field.id) || ids.has(field.id)) {
      errors.push('字段 ID 无效或重复。')
      continue
    }
    ids.add(field.id)
    if (typeof field.label !== 'string' || !field.label.trim() || field.label.length > 60) errors.push('字段标题需要 1–60 个字符。')
    if (!['text', 'number', 'select'].includes(field.type)) errors.push('字段类型不受支持。')
    if (typeof field.required !== 'boolean') errors.push('required 必须是布尔值。')
    if (field.type === 'select' && (!Array.isArray(field.options) || field.options.length === 0 || field.options.length > 20 || field.options.some((option: unknown) => typeof option !== 'string' || !option.trim()))) errors.push('选择字段需要 1–20 个有效选项。')
  }
  return errors
}

export function validateValues(fields: Field[], values: FormValues): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const field of fields) {
    const value = values[field.id]
    const empty = value === undefined || String(value).trim() === ''
    if (empty) {
      if (field.required) errors[field.id] = `${field.label}不能为空。`
      continue
    }
    if (field.type === 'number' && !Number.isFinite(Number(value))) errors[field.id] = `${field.label}必须是有限数字。`
    if (field.type === 'select' && !field.options?.includes(String(value))) errors[field.id] = `${field.label}的选项无效。`
  }
  return errors
}
