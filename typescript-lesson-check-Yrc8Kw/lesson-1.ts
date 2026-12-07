type TupleValues<Items extends readonly unknown[]> = Items[number]

type KeysWithValue<Shape, Value> = {
  [Key in keyof Shape]-?: NonNullable<Shape[Key]> extends Value ? Key : never
}[keyof Shape]

type PickWithValue<Shape, Value> = Pick<Shape, KeysWithValue<Shape, Value>>

type DeepReadonly<Value> = Value extends (...arguments_: infer Arguments) => infer Result
  ? (...arguments_: Arguments) => Result
  : Value extends readonly unknown[]
    ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
    : Value extends object
      ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
      : Value

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends
  (<Value>() => Value extends Right ? 1 : 2)
    ? true
    : false
type Expect<Condition extends true> = Condition

type State = TupleValues<readonly ['queued', 'running', 'done']>
type Profile = { id: string; age: number; nickname?: string }
type StringFields = PickWithValue<Profile, string>
type Stored = DeepReadonly<{
  profile: { id: string }
  tags: string[]
  pair: readonly [number, { ok: boolean }]
}>

type TypeCases = [
  Expect<Equal<State, 'queued' | 'running' | 'done'>>,
  Expect<Equal<StringFields, { id: string; nickname?: string }>>,
  Expect<Equal<Stored['tags'], readonly string[]>>,
  Expect<Equal<Stored['pair'][1], { readonly ok: boolean }>>,
]

const profile: StringFields = { id: 'u-1', nickname: 'Ada' }
console.log(profile.id)
