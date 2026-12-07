import Foundation
import ImageIO
import UniformTypeIdentifiers

enum DayPhotoRenderer {
  enum Failure: Error { case unreadable, cannotEncode }

  static func prepare(source url: URL, directory: URL) throws -> [String: String] {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary)
    else { throw Failure.unreadable }
    let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any] ?? [:]
    var result = captureMetadata(properties)
    for (name, limit) in [("full", 800), ("preview", 200)] {
      let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: limit]
      let file = directory.appendingPathComponent(name + ".jpg")
      guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
            let output = CGImageDestinationCreateWithURL(file as CFURL, UTType.jpeg.identifier as CFString, 1, nil)
      else { throw Failure.unreadable }
      CGImageDestinationAddImage(output, image, [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
      guard CGImageDestinationFinalize(output) else { throw Failure.cannotEncode }
      result[name] = file.absoluteString
    }
    return result
  }

  private static func captureMetadata(_ properties: [CFString: Any]) -> [String: String] {
    var result = [String: String]()
    let exif = properties[kCGImagePropertyExifDictionary] as? [CFString: Any]
    let tiff = properties[kCGImagePropertyTIFFDictionary] as? [CFString: Any]
    if let timestamp = (exif?[kCGImagePropertyExifDateTimeOriginal] ?? tiff?[kCGImagePropertyTIFFDateTime]) as? String {
      let formatter = DateFormatter()
      formatter.locale = Locale(identifier: "en_US_POSIX")
      formatter.dateFormat = "yyyy:MM:dd HH:mm:ssXXXXX"
      let offset = exif?[kCGImagePropertyExifOffsetTimeOriginal] as? String ?? "Z"
      if let date = formatter.date(from: timestamp + offset) {
        result["taken_at"] = ISO8601DateFormatter().string(from: date)
      }
    }
    if let gps = properties[kCGImagePropertyGPSDictionary] as? [CFString: Any],
       let lat = gps[kCGImagePropertyGPSLatitude] as? Double, let lon = gps[kCGImagePropertyGPSLongitude] as? Double,
       let north = gps[kCGImagePropertyGPSLatitudeRef] as? String, let east = gps[kCGImagePropertyGPSLongitudeRef] as? String {
      result["latitude"] = String(north == "S" ? -abs(lat) : abs(lat))
      result["longitude"] = String(east == "W" ? -abs(lon) : abs(lon))
    }
    return result
  }
}
