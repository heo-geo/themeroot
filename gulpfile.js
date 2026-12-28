// Tasks live in devops/gulp/tasks.ts (type-checked and linted); every pnpm
// script compiles devops/ before running gulp.
export {
  build as default,
  watching,
  packagesBundle,
} from './devops/dist/gulp/tasks.js'
