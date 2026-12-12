const path = require('path')
const fs = require('fs')
const { withDangerousMod, withFinalizedMod } = require('expo/config-plugins')

const SPLASH_IMAGE = path.join(__dirname, '..', 'assets', 'splashscreen-loader.jpg')

const BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<bitmap xmlns:android="http://schemas.android.com/apk/res/android"
    android:src="@drawable/splashscreen_bg_image"
    android:gravity="fill" />
`

const EMPTY_ICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="@android:color/transparent" />
</shape>
`

function patchStylesXml(stylesPath) {
  if (!fs.existsSync(stylesPath)) return
  let xml = fs.readFileSync(stylesPath, 'utf8')
  xml = xml.replace(
    /(<item name="(?:android:)?windowSplashScreenBackground">)[^<]*(<\/item>)/,
    '$1@drawable/splashscreen_bg$2'
  )
  xml = xml.replace(
    /(<item name="(?:android:)?windowSplashScreenAnimatedIcon">)[^<]*(<\/item>)/,
    '$1@drawable/splashscreen_icon_empty$2'
  )
  if (!xml.includes('name="android:windowBackground"')) {
    xml = xml.replace(
      /<item name="postSplashScreenTheme">/,
      '    <item name="android:windowBackground">@drawable/splashscreen_bg</item>\n    <item name="postSplashScreenTheme">'
    )
  }
  fs.writeFileSync(stylesPath, xml)
}

function withSplashDrawables(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const resDir = path.join(config.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res')
      const nodpiDir = path.join(resDir, 'drawable-nodpi')
      const drawableDir = path.join(resDir, 'drawable')
      fs.mkdirSync(nodpiDir, { recursive: true })
      fs.mkdirSync(drawableDir, { recursive: true })
      fs.copyFileSync(SPLASH_IMAGE, path.join(nodpiDir, 'splashscreen_bg_image.jpg'))
      fs.writeFileSync(path.join(drawableDir, 'splashscreen_bg.xml'), BG_XML)
      fs.writeFileSync(path.join(drawableDir, 'splashscreen_icon_empty.xml'), EMPTY_ICON_XML)
      return config
    },
  ])
}

function withSplashStylesFinalized(config) {
  return withFinalizedMod(config, ['android', async (config) => {
    const stylesPath = path.join(
      config.modRequest.platformProjectRoot,
      'app', 'src', 'main', 'res', 'values', 'styles.xml'
    )
    patchStylesXml(stylesPath)
    return config
  }])
}

module.exports = function withAndroidSplashImage(config) {
  config = withSplashDrawables(config)
  config = withSplashStylesFinalized(config)
  return config
}
