// Static image imports resolve to an asset id that <Image source> accepts.
declare module '*.jpg' {
  const source: number
  export default source
}
declare module '*.png' {
  const source: number
  export default source
}
