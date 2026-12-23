// Database rows have no fixed shape here, so we say "any field".
// This is the only place in the project where we allow `any`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;