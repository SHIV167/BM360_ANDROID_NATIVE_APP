const {
  withGradleProperties,
  withAppBuildGradle,
} = require('expo/config-plugins')

const ABIS = ['arm64-v8a', 'armeabi-v7a']
const ABI_PROPERTY = ABIS.join(',')
const ABI_FILTERS = ABIS.map((abi) => `'${abi}'`).join(', ')

function withAbiGradleProperty(config) {
  return withGradleProperties(config, (config) => {
    const existing = config.modResults.find(
      (item) => item.type === 'property' && item.key === 'reactNativeArchitectures'
    )
    if (existing) {
      existing.value = ABI_PROPERTY
    } else {
      config.modResults.push({
        type: 'property',
        key: 'reactNativeArchitectures',
        value: ABI_PROPERTY,
      })
    }
    return config
  })
}

function withAbiFilters(config) {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.contents.includes('abiFilters')) {
      return config
    }
    const ndkBlock = `ndk {\n            abiFilters ${ABI_FILTERS}\n        }\n        `
    config.modResults.contents = config.modResults.contents.replace(
      /defaultConfig\s*\{/,
      (match) => `${match}\n        ${ndkBlock}`
    )
    return config
  })
}

module.exports = function withAndroidAbis(config) {
  config = withAbiGradleProperty(config)
  config = withAbiFilters(config)
  return config
}
