import XCTest
import ImageIO
import UniformTypeIdentifiers
@testable import DayPhotoRenderer

final class DayPhotoRendererTests: XCTestCase {
  func testOrientedOriginalProducesBoundedJPEGsAndCaptureMetadata() throws {
    let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: directory) }
    let input = directory.appendingPathComponent("source.jpg")
    let context = try XCTUnwrap(CGContext(data: nil, width: 1200, height: 600, bitsPerComponent: 8,
      bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
    let source = try XCTUnwrap(CGImageDestinationCreateWithURL(input as CFURL, UTType.jpeg.identifier as CFString, 1, nil))
    let metadata: [CFString: Any] = [kCGImagePropertyOrientation: 6,
      kCGImagePropertyExifDictionary: [kCGImagePropertyExifDateTimeOriginal: "2026:12:07 11:00:00", kCGImagePropertyExifOffsetTimeOriginal: "+01:00"],
      kCGImagePropertyGPSDictionary: [kCGImagePropertyGPSLatitude: 47.1, kCGImagePropertyGPSLatitudeRef: "N",
        kCGImagePropertyGPSLongitude: 11.1, kCGImagePropertyGPSLongitudeRef: "W"]]
    CGImageDestinationAddImage(source, try XCTUnwrap(context.makeImage()), metadata as CFDictionary)
    XCTAssertTrue(CGImageDestinationFinalize(source))
    let original = try Data(contentsOf: input)
    let result = try DayPhotoRenderer.prepare(source: input, directory: directory)
    XCTAssertEqual(result["taken_at"], "2026-12-07T10:00:00Z")
    XCTAssertEqual(try XCTUnwrap(Double(result["latitude"] ?? "")), 47.1, accuracy: 0.0001)
    XCTAssertEqual(try XCTUnwrap(Double(result["longitude"] ?? "")), -11.1, accuracy: 0.0001)
    for (name, width, height) in [("preview", 100, 200), ("full", 400, 800)] {
      let url = try XCTUnwrap(URL(string: try XCTUnwrap(result[name])))
      let image = try XCTUnwrap(CGImageSourceCreateWithURL(url as CFURL, nil))
      XCTAssertEqual(CGImageSourceGetType(image) as String?, UTType.jpeg.identifier)
      let properties = try XCTUnwrap(CGImageSourceCopyPropertiesAtIndex(image, 0, nil) as? [CFString: Any])
      XCTAssertEqual(properties[kCGImagePropertyPixelWidth] as? Int, width)
      XCTAssertEqual(properties[kCGImagePropertyPixelHeight] as? Int, height)
    }
    XCTAssertEqual(try Data(contentsOf: input), original)
  }
}
