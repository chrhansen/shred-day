// swift-tools-version: 5.9
import PackageDescription

let package = Package(name: "DayPhotoRenderer", platforms: [.macOS(.v12)], targets: [
  .target(name: "DayPhotoRenderer", path: "ios", exclude: ["DayPhotosModule.swift", "DayPhotos.podspec"]),
  .testTarget(name: "DayPhotoRendererTests", dependencies: ["DayPhotoRenderer"], path: "tests")
])
