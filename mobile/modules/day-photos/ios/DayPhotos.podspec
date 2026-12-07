Pod::Spec.new do |s|
  s.name = 'DayPhotos'
  s.version = '1.0.0'
  s.summary = 'Prepare Shred.Day photo attachments on the device'
  s.author = 'Shred.Day'
  s.homepage = 'https://shred.day'
  s.license = { :type => 'Proprietary' }
  s.source = { :git => 'https://github.com/chrhansen/shred-day.git' }
  s.platform = :ios, '16.4'
  s.static_framework = true
  s.swift_version = '5.9'
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
