Pod::Spec.new do |s|
  s.name           = 'BubbleLayer'
  s.version        = '1.0.0'
  s.summary        = 'Keeps the app\'s floating show bubble above a native sheet'
  s.description    = 'Brings the layer that holds the live and replay bubbles back in front of a sheet presented over the app (Shopify Checkout Kit).'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,swift}"
end
