export type ChunkInfo = {
  fileName: string
  bytes: number
  isEntry: boolean
  imports: string[]
}
