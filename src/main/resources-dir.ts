import * as nodePath from 'path'

/**
 * The app's resources folder for an app path (app.getAppPath()). In development that is the
 * project root. Packaged it is .../resources/app.asar, and electron-builder puts resources/**
 * unpacked (asarUnpack in electron-builder.yml) in the app.asar.unpacked folder next to it.
 */
export function resourcesDir(appPath: string, pathImpl: typeof nodePath = nodePath): string {
  if (pathImpl.basename(appPath) === 'app.asar') {
    return pathImpl.join(pathImpl.dirname(appPath), 'app.asar.unpacked', 'resources')
  }
  return pathImpl.join(appPath, 'resources')
}
